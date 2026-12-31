import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentKid } from "@/lib/auth";
import { getReport, HttpError } from "@/lib/quiz-service";
import StartQuizButton from "@/components/StartQuizButton";
import {
  DIFFICULTY_ICON,
  DIFFICULTY_LABEL,
  MEDAL_ICON,
  MEDAL_LABEL,
  nextDifficulty,
  previousDifficulty,
} from "@/lib/engine";

export const dynamic = "force-dynamic";

function barColor(pct: number) {
  if (pct >= 85) return "bg-emerald-500";
  if (pct >= 70) return "bg-sky-500";
  if (pct >= 50) return "bg-amber-500";
  return "bg-rose-500";
}

export default async function ResultsPage({ params }: { params: Promise<{ id: string }> }) {
  const kid = await getCurrentKid();
  if (!kid) redirect("/");
  const { id } = await params;

  let view;
  try {
    view = await getReport(kid.id, id);
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    if (e instanceof HttpError && e.status === 409) redirect(`/quiz/${id}`);
    throw e;
  }
  const { report, review, subject } = view;
  const wrong = review.filter((r) => !r.isCorrect);

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-5">
      <div className="card p-4 text-center sm:p-6">
        <p className="text-7xl" aria-hidden>{report.medal === "none" ? "💪" : MEDAL_ICON[report.medal]}</p>
        <p className="mt-1 text-xl font-black text-amber-600">{MEDAL_LABEL[report.medal]}</p>
        <h1 className="mt-2 text-3xl font-black">{report.headline}</h1>
        <p className="text-indigo-900/70">
          You finished your {subject.name} quiz at the {DIFFICULTY_ICON[view.difficulty]} {DIFFICULTY_LABEL[view.difficulty]} level.
        </p>
        {view.hintsAwarded > 0 && (
          <p className="mx-auto mt-2 inline-block rounded-full bg-amber-100 px-4 py-1 font-black text-amber-800">
            💡 You earned {view.hintsAwarded} {view.hintsAwarded === 1 ? "hint" : "hints"}!
          </p>
        )}
        <p className="mt-3 text-6xl font-black text-indigo-700">{report.score}<span className="text-2xl">/100</span></p>
        <p className="font-bold">{report.level}</p>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-emerald-50 p-3"><div className="text-2xl font-black">{report.correct}</div>Correct</div>
          <div className="rounded-2xl bg-rose-50 p-3"><div className="text-2xl font-black">{report.incorrect}</div>Incorrect</div>
          <div className="rounded-2xl bg-indigo-50 p-3"><div className="text-2xl font-black">{report.skipped}</div>Skipped</div>
        </div>
      </div>

      <section className="card p-4 sm:p-6">
        <h2 className="mb-3 text-xl font-black">How you did on each topic</h2>
        <ul className="flex flex-col gap-3">
          {report.topics.map((t) => (
            <li key={t.topicId}>
              <div className="flex justify-between font-bold">
                <span>{t.topicName}</span>
                <span>{t.correct}/{t.attempted} · {t.pct}%</span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-indigo-50">
                <div className={`h-full rounded-full ${barColor(t.pct)}`} style={{ width: `${t.pct}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-lg font-black">🌟 What you did well</h2>
          <p className="mt-1">
            {report.strengths.length
              ? `You understood ${report.strengths.join(" and ")} very well!`
              : "You gave it a good try. Every quiz makes you stronger."}
          </p>
        </div>
        <div className="card p-5">
          <h2 className="text-lg font-black">📚 What you can improve</h2>
          <p className="mt-1">
            {report.toImprove.length
              ? `Let's revise ${report.toImprove.join(" and ")}. Read the explanations below, then try again.`
              : "Nothing to fix this time. Try a harder quiz soon!"}
          </p>
        </div>
      </section>

      <section className="card bg-gradient-to-r from-indigo-600 to-pink-500 p-4 text-white sm:p-6">
        <h2 className="text-xl font-black">Your next mission 🚀</h2>
        <p className="mt-1 text-lg">{report.nextMission}</p>
      </section>

      {wrong.length > 0 && (
        <section className="card p-4 sm:p-6">
          <h2 className="mb-3 text-xl font-black">Let's look at the ones to learn from</h2>
          <ul className="flex flex-col gap-4">
            {wrong.map((r) => (
              <li key={r.position} className="rounded-2xl bg-rose-50 p-4">
                <p className="font-black">{r.text}</p>
                {r.selectedIndex >= 0 ? (
                  <p>Your answer: <b>{r.options[r.selectedIndex]}</b></p>
                ) : (
                  <p>You skipped this question.</p>
                )}
                <p>Correct answer: <b>{r.options[r.correctIndex]}</b></p>
                <p className="mt-1 text-indigo-900/80">{r.explanation}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <StartQuizButton subject={subject.slug} difficulty={view.difficulty} label={`Play ${DIFFICULTY_LABEL[view.difficulty]} again ▶`} />
        {nextDifficulty(view.difficulty) && (
          <StartQuizButton
            subject={subject.slug}
            difficulty={nextDifficulty(view.difficulty)!}
            label={`Try ${DIFFICULTY_LABEL[nextDifficulty(view.difficulty)!]} level ⬆`}
            ghost
          />
        )}
        {report.medal === "none" && previousDifficulty(view.difficulty) && (
          <StartQuizButton
            subject={subject.slug}
            difficulty={previousDifficulty(view.difficulty)!}
            label={`Try ${DIFFICULTY_LABEL[previousDifficulty(view.difficulty)!]} level ⬇`}
            ghost
          />
        )}
        <Link href={`/subjects?tab=${subject.category}`} className="btn btn-ghost">Pick another subject</Link>
        <Link href="/progress" className="btn btn-ghost">My progress 📈</Link>
      </div>
    </div>
  );
}
