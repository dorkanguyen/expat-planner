"use client";
import { useApp } from "@/components/AppState";
import { MapView } from "@/components/MapView";
import { ProfileView } from "@/views/ProfileView";
import { CityView } from "@/views/CityView";
import { CompareView } from "@/views/CompareView";
import { MethodologyView } from "@/views/MethodologyView";
import { VacationView } from "@/views/VacationView";

export default function Page() {
  const { view } = useApp();
  switch (view) {
    case "profil": return <ProfileView />;
    case "varos": return <CityView />;
    case "osszevetes": return <CompareView />;
    case "modszertan": return <MethodologyView />;
    case "nyaralas": return <VacationView />;
    default: return <MapView />;
  }
}
