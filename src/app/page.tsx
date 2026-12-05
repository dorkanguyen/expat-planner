"use client";
import { useApp } from "@/components/AppState";
import { ProfileView } from "@/views/ProfileView";
import { MethodologyView } from "@/views/MethodologyView";
import { CommunityView } from "@/views/CommunityView";
import { RankingView } from "@/views/RankingView";

/** The map always lives in the background (Shell); the other views slide over it as panels. */
export default function Page() {
  const { view } = useApp();
  switch (view) {
    case "profile": return <ProfileView />;
    case "community": return <CommunityView />;
    case "ranking": return <RankingView />;
    case "method": return <MethodologyView />;
    default: return null;
  }
}
