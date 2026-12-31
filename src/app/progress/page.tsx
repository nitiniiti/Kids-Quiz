import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentKid } from "@/lib/auth";
import { getProgress } from "@/lib/quiz-service";
import { DIFFICULTY_ICON, DIFFICULTY_LABEL, MEDAL_ICON } from "@/lib/engine";

export const dynamic = "force-dynamic";

export default async function ProgressPage() {
  const kid = await getCurrentKid();
  if (!kid) redirect("/");
  const p = await getProgress(kid.id);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-3xl font-black">{kid.avatar} {kid.name}'s progress</h1>
        <p className="text-indigo-900/70">
          Age {kid.age} · @{kid.username}
        </p>
      </div>

      {p.totalQuizzes === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-5xl" aria-hidden>🌱</p>
          <p className="mt-2 text-xl font-bold">No quizzes yet. Your progress will grow here!</p>
          <Link href="/subjects" className="btn mt-4">Take my first quiz</Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card p-5 text-center">
              <div className="text-4xl font-black text-indigo-700">{p.totalQuizzes}</div>Quizzes finished
            </div>
            <div className="card p-5 text-center">
              <div className="text-4xl font-black text-indigo-700">{p.overallAccuracy}%</div>Overall accuracy
            </div>
            <div className="card p-5 text-center">
              <div className="flex flex-wrap items-center justify-center gap-x-3 text-xl font-black text-indigo-700 sm:text-2xl">
                <span>🥇 {p.medals.gold}</span>
                <span>🥈 {p.medals.silver}</span>
                <span>🥉 {p.medals.bronze}</span>
              </div>
              Medals won
            </div>
            <div className="card p-5 text-center">
              <div className="text-4xl font-black text-amber-600">💡 {kid.hints}</div>Hints available
            </div>
          </div>

          <section className="card mt-3 p-5 sm:mt-4">
            <h2 className="mb-3 text-xl font-black">Recent quizzes</h2>
            <ul className="divide-y divide-indigo-50">
              {p.history.map((h) => (
                <li key={h.id}>
                  <Link href={`/results/${h.id}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 py-2 hover:bg-indigo-50">
                    <span className="font-bold">
                      {h.emoji} {h.subjectName} <span className="font-normal text-indigo-900/60">
                        {DIFFICULTY_ICON[h.difficulty]} {DIFFICULTY_LABEL[h.difficulty]}
                      </span>
                    </span>
                    <span className="text-indigo-900/70">
                      {new Date(h.completedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </span>
                    <span className="font-black text-indigo-700">
                      {h.medal && MEDAL_ICON[h.medal]} {h.correct}/{h.total} · {h.score}%
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
