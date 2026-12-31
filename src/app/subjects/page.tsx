import { existsSync } from "node:fs";
import path from "node:path";
import { redirect } from "next/navigation";
import { getCurrentKid } from "@/lib/auth";
import { isCategoryId, type CategoryId } from "@/lib/categories";
import { defaultDifficulty } from "@/lib/engine";
import { getTakenLevels, listSubjects } from "@/lib/quiz-service";
import SubjectBrowser from "@/components/SubjectBrowser";

export const dynamic = "force-dynamic";

/** A picture dropped into public/images/subjects/<slug>.(webp|png|jpg) replaces the drawn tile. */
function subjectArtUrl(slug: string): string | null {
  for (const ext of ["webp", "png", "jpg", "jpeg"]) {
    if (existsSync(path.join(process.cwd(), "public", "images", "subjects", `${slug}.${ext}`))) {
      return `/images/subjects/${slug}.${ext}`;
    }
  }
  return null;
}

export default async function SubjectsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const kid = await getCurrentKid();
  if (!kid) redirect("/");
  const { tab } = await searchParams;
  const [subjects, taken] = await Promise.all([listSubjects(), getTakenLevels(kid.id)]);
  const initialTab: CategoryId = isCategoryId(tab) ? tab : "learn";

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-black sm:text-4xl">Hello, {kid.name}! {kid.avatar}</h1>
        <p className="text-base text-indigo-900/80 sm:text-lg">
          What would you like to play today? Win medals to earn more hints: 🥇 +3, 🥈 +2, 🥉 +1.
        </p>
      </div>
      <SubjectBrowser
        initialTab={initialTab}
        suggested={defaultDifficulty(kid.age)}
        subjects={subjects.map((s) => ({
          slug: s.slug,
          name: s.name,
          emoji: s.emoji,
          blurb: s.blurb,
          category: s.category,
          taken: taken[s.slug] ?? {},
          artUrl: subjectArtUrl(s.slug),
        }))}
      />
    </div>
  );
}
