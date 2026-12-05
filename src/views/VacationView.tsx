import { Palmtree } from "lucide-react";

export function VacationView() {
  return (
    <div className="mx-auto flex max-w-[640px] flex-col items-center gap-4 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full border border-edge text-acc"><Palmtree size={24} /></span>
      <div className="label">Hamarosan</div>
      <h1 className="font-display text-[40px] font-semibold leading-none tracking-[-0.03em]">Nyaralástervező</h1>
      <p className="text-[15px] leading-relaxed text-fg-2">A havi megtakarításodból és a város repülőtereiből megmutatjuk, hova juthatsz el hétvégére vagy egy hétre, és ez mennyibe kerül az 5 éves vagyonodból. Valós járatadathoz fizetős API kell, ezért ez a hackathon után jön.</p>
    </div>
  );
}
