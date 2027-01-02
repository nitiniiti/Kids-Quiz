"use client";

import { useRef, useState } from "react";
import { CATEGORIES, type CategoryId } from "@/lib/categories";
import type { Difficulty, Medal } from "@/lib/engine";
import SubjectCard from "./SubjectCard";

export type BrowserSubject = {
  slug: string;
  name: string;
  emoji: string;
  blurb: string;
  category: CategoryId;
  taken: Partial<Record<Difficulty, Medal>>;
  artUrl: string | null;
};

const BG: Record<string, string> = {
  science: "from-emerald-100 to-emerald-50",
  geography: "from-sky-100 to-sky-50",
  computer: "from-violet-100 to-violet-50",
  maths: "from-amber-100 to-amber-50",
  history: "from-yellow-100 to-amber-50",
  english: "from-lime-100 to-green-50",
  "logical-reasoning": "from-fuchsia-100 to-purple-50",
  "animals-nature": "from-green-100 to-lime-50",
  "art-creativity": "from-pink-100 to-rose-50",
  movies: "from-rose-100 to-rose-50",
  superheroes: "from-red-100 to-orange-50",
  sports: "from-lime-100 to-lime-50",
  "space-astronomy": "from-indigo-100 to-slate-50",
  environment: "from-emerald-100 to-green-50",
  "inventions-discoveries": "from-yellow-100 to-orange-50",
  "india-culture": "from-orange-100 to-green-50",
  "general-knowledge": "from-cyan-100 to-blue-50",
  "money-finance": "from-emerald-100 to-yellow-50",
  "health-hygiene": "from-sky-100 to-emerald-50",
  "manners-values": "from-pink-100 to-amber-50",
  "responsibility-time": "from-orange-100 to-yellow-50",
  "digital-safety": "from-indigo-100 to-cyan-50",
  "music-entertainment": "from-fuchsia-100 to-indigo-50",
};

/** Five tabs (Learn, Think, Explore, Have Fun, Good Habits). Each tab shows its own subjects. */
export default function SubjectBrowser({
  subjects,
  suggested,
  initialTab,
}: {
  subjects: BrowserSubject[];
  suggested: Difficulty;
  initialTab: CategoryId;
}) {
  const tabs = CATEGORIES.filter((c) => subjects.some((s) => s.category === c.id));
  const [active, setActive] = useState<CategoryId>(tabs.some((t) => t.id === initialTab) ? initialTab : tabs[0]?.id ?? "learn");
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  function select(id: CategoryId) {
    setActive(id);
    // Keep the tab in the address so Back, Reload and "Pick another subject" return to it.
    window.history.replaceState(null, "", `?tab=${id}`);
  }

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = tabs[(index + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
    select(next.id);
    tabRefs.current[next.id]?.focus();
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="tablist" aria-label="Quiz categories" className="grid grid-cols-5 gap-1 sm:gap-2 rounded-3xl bg-white/70 p-1.5 shadow-inner sm:gap-2 sm:p-2">
        {tabs.map((t, i) => {
          const selected = t.id === active;
          return (
            <button key={t.id} id={`tab-${t.id}`} role="tab" type="button" aria-selected={selected} aria-controls={`panel-${t.id}`}
              tabIndex={selected ? 0 : -1} ref={(el) => { tabRefs.current[t.id] = el; }}
              onClick={() => select(t.id)} onKeyDown={(e) => onKeyDown(e, i)}
              className={`flex min-w-0 flex-col items-center rounded-2xl px-1 py-2 text-xs font-black transition sm:flex-row sm:justify-center sm:gap-2 sm:px-3 sm:py-3 sm:text-base ${
                selected ? "bg-indigo-600 text-white shadow-md" : "text-indigo-900 hover:bg-indigo-50"
              }`}>
              <span className="text-xl sm:text-2xl" aria-hidden>{t.emoji}</span>
              <span className="truncate">{t.name}</span>
            </button>
          );
        })}
      </div>

      {tabs.map((t) => (
        <section key={t.id} id={`panel-${t.id}`} role="tabpanel" aria-labelledby={`tab-${t.id}`} hidden={t.id !== active}>
          <p className="mb-3 font-bold text-indigo-900/70">{t.tagline}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {subjects.filter((s) => s.category === t.id).map((s) => (
              <SubjectCard key={s.slug} subject={s} suggested={suggested} taken={s.taken} artUrl={s.artUrl} className={BG[s.slug] ?? ""} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
