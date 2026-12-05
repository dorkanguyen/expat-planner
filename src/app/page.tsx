"use client";
import { useApp } from "@/components/AppState";
import { ProfileView } from "@/views/ProfileView";
import { CityView } from "@/views/CityView";
import { CompareView } from "@/views/CompareView";
import { MethodologyView } from "@/views/MethodologyView";
import { VacationView } from "@/views/VacationView";

/** A térkép mindig a háttérben él (Shell); a többi nézet panelként csúszik fölé. */
export default function Page() {
  const { view } = useApp();
  switch (view) {
    case "profil": return <ProfileView />;
    case "varos": return <CityView />;
    case "osszevetes": return <CompareView />;
    case "modszertan": return <MethodologyView />;
    case "nyaralas": return <VacationView />;
    default: return null;
  }
}
