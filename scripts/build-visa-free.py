"""Build src/data/facts/visa-free.json from the Passport Index dataset.

Usage (download the CSV first, then pass its path):
  curl -L -o /tmp/passport-index-tidy.csv \
    https://raw.githubusercontent.com/ilyankou/passport-index-dataset/master/passport-index-tidy.csv
  python3 scripts/build-visa-free.py /tmp/passport-index-tidy.csv 2026-12-05

Only short visits (tourism/business) are covered; this is not a right to work.
"""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src/data/facts/visa-free.json"
CITIES = ROOT / "src/data/facts/countries.json"

# App country name -> dataset country name, where they differ
ALIAS = {"Czechia": "Czech Republic", "USA": "United States", "Türkiye": "Turkey", "China (Hong Kong)": "Hong Kong"}


def main(csv_path: str, checked: str) -> None:
    countries = json.loads(CITIES.read_text())
    passports, destinations = countries["nationalities"], countries["destinations"]
    rows = {}
    for r in csv.DictReader(open(csv_path, encoding="utf-8")):
        rows[(r["Passport"], r["Destination"])] = r["Requirement"]
    table = {}
    for p in passports:
        for d in destinations:
            if p == d:
                continue
            req = rows.get((ALIAS.get(p, p), ALIAS.get(d, d)))
            if req is not None:
                table.setdefault(p, {})[d] = req
    doc = {
        "about": "Short-visit entry rules by passport (not a right to work). Numbers = visa-free days.",
        "source": {
            "url": "https://github.com/ilyankou/passport-index-dataset",
            "publisher": "Passport Index dataset (ilyankou, GitHub, MIT licence)",
            "title": "Passport Index 2019-2025: visa requirements for 199 countries",
        },
        "note": "Third-party dataset, archived; data up to 2025. Not checked against official sources.",
        "checked": checked,
        "status": "unverified",
        "requirements": table,
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n")
    print(f"{OUT}: {sum(len(v) for v in table.values())} pairs")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
