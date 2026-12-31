"use client";

import { useState } from "react";
import { DIFFICULTIES, DIFFICULTY_ICON, DIFFICULTY_LABEL, MEDAL_ICON, MEDAL_LABEL, type Difficulty, type Medal } from "@/lib/engine";
import StartQuizButton from "./StartQuizButton";
import SubjectArt from "./SubjectArt";

export default function SubjectCard({
  subject,
  suggested,
  taken,
  artUrl,
  className,
}: {
  subject: { slug: string; name: string; emoji: string; blurb: string };
  suggested: Difficulty;
  /** Best medal per level, for the levels this child has already finished. */
  taken: Partial<Record<Difficulty, Medal>>;
  artUrl?: string | null;
  className?: string;
}) {
  const [level, setLevel] = useState<Difficulty>(suggested);

  return (
    <div className={`card flex flex-col gap-3 bg-gradient-to-br p-4 sm:p-5 ${className ?? ""}`}>
      <div className="flex items-center gap-3">
        <SubjectArt slug={subject.slug} emoji={subject.emoji} imageUrl={artUrl} />
        <div className="min-w-0">
          <h2 className="text-xl font-black leading-tight sm:text-2xl">{subject.name}</h2>
          <p className="text-sm text-indigo-900/70 sm:text-base">{subject.blurb}</p>
        </div>
      </div>

      <fieldset>
        <legend className="mb-1 text-sm font-bold text-indigo-900/70">Choose your level</legend>
        <div className="flex gap-2">
          {DIFFICULTIES.map((d) => {
            const medal = taken[d];
            const done = medal !== undefined;
            const selected = level === d;
            return (
              <button key={d} type="button" onClick={() => setLevel(d)} aria-pressed={selected}
                aria-label={`${DIFFICULTY_LABEL[d]} level${done ? `, already taken${medal !== "none" ? `, ${MEDAL_LABEL[medal]}` : ""}` : ""}`}
                className={`flex min-w-0 flex-1 basis-0 items-center justify-center gap-1 whitespace-nowrap rounded-full border-2 px-1 py-2.5 text-xs font-bold sm:px-2 sm:text-sm ${selected ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-100 bg-white"
                  }`}>
                <span>{DIFFICULTY_ICON[d]} {DIFFICULTY_LABEL[d]}</span>
                {done && (
                  <span className={selected ? "text-white" : "text-emerald-600"} aria-hidden>
                    ✔{medal !== "none" && MEDAL_ICON[medal]}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-indigo-900/60 sm:text-sm">10 questions · about 10 minutes</p>
        <StartQuizButton subject={subject.slug} difficulty={level} />
      </div>
    </div>
  );
}
