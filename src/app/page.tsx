"use client";
import { useApp } from "@/components/AppState";
import { ProfileView } from "@/views/ProfileView";
import { CityView } from "@/views/CityView";
import { CompareView } from "@/views/CompareView";
import { MethodologyView } from "@/views/MethodologyView";
import { VacationView } from "@/views/VacationView";
import { SwapView } from "@/views/SwapView";
import { CommunityView } from "@/views/CommunityView";

/** The map always lives in the background (Shell); the other views slide over it as panels. */
export default function Page() {
  const { view } = useApp();
  switch (view) {
    case "profile": return <ProfileView />;
    case "community": return <CommunityView />;
    case "swap": return <SwapView />;
    case "city": return <CityView />;
    case "compare": return <CompareView />;
    case "method": return <MethodologyView />;
    case "vacation": return <VacationView />;
    default: return null;
  }
}
