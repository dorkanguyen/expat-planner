"""Import the European city database (xlsx) into src/data/facts/eurostat-cities.json.

Usage: python3 scripts/import-eurostat-xlsx.py <path to european-city-database_vX.xlsx>
Reads the cached values of 'City table', 'All cities', 'Prices', 'Wage check', 'City check',
'Sources' and 'Read me' (standard library only).
Every number comes from the workbook; nothing is added here.
"""
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "src/data/facts/eurostat-cities.json"
# workbook city name -> app city id (cities.ts)
IDS = {
    "Athens": "athens", "Berlin": "berlin", "Bratislava": "bratislava", "Brussels": "brussels", "Bucharest": "bucharest",
    "Budapest": "budapest", "Copenhagen": "copenhagen", "Dublin": "dublin", "Helsinki": "helsinki", "Lisbon": "lisbon",
    "Ljubljana": "ljubljana", "Luxembourg": "luxembourg", "Madrid": "madrid", "Munich": "munich", "Nicosia": "nicosia",
    "Paris": "paris", "Prague": "prague", "Riga": "riga", "Rome": "rome", "Stockholm": "stockholm", "Tallinn": "tallinn",
    "The Hague": "thehague", "Valletta": "valletta", "Vienna": "vienna", "Vilnius": "vilnius", "Warsaw": "warsaw", "Zagreb": "zagreb",
    "Ankara": "ankara", "Belgrade": "belgrade", "Bern": "bern", "Geneva": "geneva", "London": "london", "Oslo": "oslo",
    "Podgorica": "podgorica", "Reykjavik": "reykjavik", "Sarajevo": "sarajevo", "Sofia": "sofia", "Tirana": "tirana",
}
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"


def col_index(ref: str) -> int:
    n = 0
    for ch in re.match("[A-Z]+", ref)[0]:
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_sheets(path: str) -> dict[str, list[list]]:
    """sheet name -> rows (row 1 first, gaps kept), cells as text or None"""
    z = zipfile.ZipFile(path)
    text = lambda el: "".join(t.text or "" for t in el.iter(NS + "t"))
    shared = [text(si) for si in ET.fromstring(z.read("xl/sharedStrings.xml"))] if "xl/sharedStrings.xml" in z.namelist() else []
    rels = {r.get("Id"): r.get("Target") for r in ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))}
    out = {}
    for s in ET.fromstring(z.read("xl/workbook.xml")).iter(NS + "sheet"):
        target = rels[s.get(REL)].lstrip("/")
        rows: list[list] = []
        for r in ET.fromstring(z.read(target if target.startswith("xl/") else f"xl/{target}")).iter(NS + "row"):
            while len(rows) < int(r.get("r")):
                rows.append([None] * 60)
            for c in r.iter(NS + "c"):
                v = c.find(NS + "v")
                val = text(c) if c.get("t") == "inlineStr" else None if v is None else shared[int(v.text)] if c.get("t") == "s" else v.text
                rows[-1][col_index(c.get("r"))] = val or None
        out[s.get("name")] = rows
    return out


def table(sheet: list[list], first: str) -> dict[str, dict]:
    """first column -> {header: value}, from the row whose first cell is `first` to the first empty row"""
    at = next(i for i, r in enumerate(sheet) if r[0] == first)
    out = {}
    for r in sheet[at + 1:]:
        if not r[0]:
            break
        out[r[0]] = {h: r[i] for i, h in enumerate(sheet[at]) if h}
    return out


def wage_check(w: dict, num) -> dict:
    """gross national pay a month in other sources; an ILO figure the workbook calls too old is left out"""
    old = w["ILO vs. database"] == "too old"
    return {
        "unece": num(w["UNECE (2024)"]), "ilo": None if old else num(w["ILO survey"]),
        "iloYear": None if old else w["ILO year"], "note": w["What to know"],
    }


def main(path: str) -> None:
    wb = read_sheets(path)
    rows = wb["City table"]
    # 'All cities': where pay and spending come from, spending year, what is missing
    overview = wb["All cities"]
    ocol = {h: i for i, h in enumerate(overview[3]) if h}
    origin = {r[0]: r for r in overview[4:] if r[0]}
    # 'Read me': "City | Where pay and spending come from | What to know"
    readme = wb["Read me"]
    start = next(i for i, r in enumerate(readme) if r[2] == "What to know") + 1
    notes = {}
    for r in readme[start:]:
        if not r[0]:
            break
        for n in r[0].split(", "):
            # "Same" refers to the row above in the workbook; spelled out so the note stands alone
            notes[n] = (r[2] or "").replace("Same tax simplification", "Take-home pay uses the average tax share for every salary")
    head = rows[3]
    col = {h: i for i, h in enumerate(head) if h}

    def g(r, name):
        return r[col[name]]

    # the check sheets write "no data" and "too old" in number cells
    num = lambda v: None if v in (None, "", "no data", "too old") else float(v)
    prices, wages, checks = table(wb["Prices"], "City"), table(wb["Wage check"], "Country"), table(wb["City check"], "City")
    cities = {}
    for r in rows[4:]:
        if not r[0]:
            continue
        name = r[0]
        if name not in IDS:
            raise SystemExit(f"unknown city in workbook: {name}")
        net = [num(g(r, f"Net pay at {p}% of average (€ / year, 2025)")) for p in (50, 67, 80, 100, 125, 167)]
        y = lambda k: num(g(r, k))
        cities[IDS[name]] = {
            "name": name, "country": g(r, "Country"), "payRegion": g(r, "Pay region"), "regionScope": g(r, "How close to the city?"),
            "currency": g(r, "Currency"),
            "origin": origin[name][ocol["Pay and spending from"]],
            "spendingYear": int(float(origin[name][ocol["Spending year"]])),
            "missing": origin[name][ocol["Missing in the budget"]],
            "note": notes.get(name),
            "rent1bed": y("Rent, 1-bed flat (€ / month, 2026)"),
            "size1bed": [y("1-bed size, from (m², 2025)"), y("1-bed size, to (m², 2025)")],
            "rentPerM2": y("Rent per m² (€ / month, 2026)"),
            "grossNational": y("Gross wage, national average (€ / year, 2025)"),
            "cityPayFactor": y("City pay factor"),
            "grossCity": y("City gross pay, average (€ / year, 2025)"),
            "netAt": net,
            "spendYear": {
                "food": y("Food (€ / person / year, 2025)"), "energy": y("Energy (€ / person / year, 2025)"),
                "clothes": y("Clothes (€ / person / year, 2025)"), "homeGoods": y("Home goods (€ / person / year, 2025)"),
                "phone": y("Phone, internet (€ / person / year, 2025)"), "recreation": y("Recreation (€ / person / year, 2025)"),
                "restaurants": y("Restaurants, hotels (€ / person / year, 2025)"), "insurance": y("Insurance, finance (€ / person / year, 2025)"),
                "personal": y("Personal, misc. (€ / person / year, 2025)"), "transport": y("Public transport (€ / person / year, 2025)"),
            },
            "growth": {
                "inflation": y("Inflation per year, 2015-25"), "rent": y("Rent growth per year, 2015-25"),
                "wage": y("Wage growth per year, 2015-25"), "currencyWeakening": y("Currency weakening vs. € per year, 2015-25"),
            },
            # price levels: Eurostat 2025 (EU = 100); World Bank 2021 updated with inflation (world = 100)
            "prices": {
                "eurostat": num(prices[name]["Helper: Eurostat 2025"]), "wbTotal": num(prices[name]["Helper: updated, total"]),
                "wbFood": num(prices[name]["Helper: updated, food"]), "wbRestaurants": num(prices[name]["Helper: updated, restaurants"]),
                "wbMinusEurostat": num(prices[name]["Updated minus Eurostat (points)"]),
            },
            "wageCheck": wage_check(wages[g(r, "Country")], num),
            "cityCheck": {
                "oecdFactor": num(checks[name]["OECD city factor"]), "year": checks[name]["Year"],
                "oecdRent": num(checks[name]["OECD average rent per m² (€)"]), "rentYear": checks[name]["Rent year"],
                "note": checks[name]["What to know"],
            },
            "fxPerEur2025": y("Exchange rate 2025 (per €, 2025)"),
        }
        if any(v is None for v in net):
            raise SystemExit(f"{name}: missing net pay level")

    src = wb["Sources"]
    sources = [
        {"dataset": r[0], "what": r[1], "year": str(r[2]), "updated": r[3] or "", "limits": r[4], "url": r[5]}
        for r in src[4:] if r[0]
    ]
    out = {
        "file": Path(path).name,
        "imported": "2026-12-28",
        "read": "2026-12-28",
        "payShares": [0.5, 0.67, 0.8, 1, 1.25, 1.67],
        "sources": sources,
        "cities": cities,
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n")
    print(f"wrote {len(cities)} cities to {OUT}")


if __name__ == "__main__":
    main(sys.argv[1])
