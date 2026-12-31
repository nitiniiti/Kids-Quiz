"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { DIFFICULTY_ICON, DIFFICULTY_LABEL } from "@/lib/engine";
import type { QuizView } from "@/lib/quiz-service";
import { PhotoCreditLink } from "./PhotoCreditLink";

type Feedback = { isCorrect: boolean; correctIndex: number; explanation: string; selectedIndex: number };

export default function QuizPlayer({ quiz, hintsAvailable }: { quiz: QuizView; hintsAvailable: number }) {
  const router = useRouter();
  const total = quiz.questions.length;

  // Resume at the first unanswered question.
  const firstOpen = quiz.questions.findIndex((q) => !q.answered);
  const [index, setIndex] = useState(firstOpen === -1 ? total - 1 : firstOpen);
  // Answers given so far, by question id. Answers are final once given.
  const [answers, setAnswers] = useState<Record<number, Feedback>>(() =>
    Object.fromEntries(quiz.questions.filter((x) => x.answered).map((x) => [x.questionId, { ...x.answered! }])),
  );
  const [hints, setHints] = useState(hintsAvailable);
  // Hints already spent on a question (kept when the page is reloaded mid-quiz).
  const [hintText, setHintText] = useState<Record<number, string>>(() =>
    Object.fromEntries(quiz.questions.filter((x) => x.hint).map((x) => [x.questionId, x.hint as string])),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const shownAt = useRef(Date.now());

  const q = quiz.questions[index];
  const feedback = answers[q.questionId] ?? null;
  const isLast = index === total - 1;
  const answeredCount = Object.keys(answers).length;
  const correctSoFar = Object.values(answers).filter((a) => a.isCorrect).length;
  const skippedIdx = quiz.questions.map((x, i) => (answers[x.questionId] ? -1 : i)).filter((i) => i >= 0);
  const allAnswered = skippedIdx.length === 0;

  function go(i: number) {
    setIndex(Math.max(0, Math.min(total - 1, i)));
    setConfirmFinish(false);
    setError(null);
    shownAt.current = Date.now();
  }

  async function choose(choice: number) {
    if (feedback || busy) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/quizzes/${quiz.id}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: q.questionId,
        selectedIndex: choice,
        timeTakenSeconds: Math.min(3600, Math.round((Date.now() - shownAt.current) / 1000)),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 401) return router.push("/");
    if (!res.ok) return setError(data.error ?? "Could not save that answer. Please try again.");
    setAnswers((a) => ({ ...a, [q.questionId]: { ...data, selectedIndex: choice } }));
  }

  async function askHint() {
    if (busy || feedback) return;
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/quizzes/${quiz.id}/hint`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ questionId: q.questionId }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.status === 401) return router.push("/");
    if (!res.ok) return setError(data.error ?? "Could not get a hint.");
    setHintText((h) => ({ ...h, [q.questionId]: data.hint }));
    setHints(data.hintsLeft);
    router.refresh(); // updates the hint count in the header
  }

  async function finish() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/quizzes/${quiz.id}/complete`, { method: "POST" });
    if (res.ok) {
      router.push(`/results/${quiz.id}`);
      router.refresh();
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "Could not finish the quiz. Please try again.");
    setBusy(false);
  }

  function tryFinish() {
    if (allAnswered) void finish();
    else setConfirmFinish(true);
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-2 sm:gap-4">
      <div>
        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3 text-xs font-bold sm:text-base">
          <span>
            {quiz.subject.emoji} {quiz.subject.name} · {DIFFICULTY_ICON[quiz.difficulty]} {DIFFICULTY_LABEL[quiz.difficulty]}
          </span>
          <span>Question {index + 1} of {total}</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-white sm:h-4" role="progressbar" aria-label="Questions answered"
          aria-valuemin={0} aria-valuemax={total} aria-valuenow={answeredCount}>
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-pink-500 transition-all"
            style={{ width: `${(answeredCount / total) * 100}%` }} />
        </div>

        {/* Jump to any question. Green is correct, red is wrong, white is not answered yet. */}
        <nav aria-label="Questions" className="mt-2 flex flex-wrap justify-center gap-1 sm:mt-3 sm:gap-1.5">
          {quiz.questions.map((x, i) => {
            const a = answers[x.questionId];
            const state = !a ? "not answered" : a.isCorrect ? "correct" : "wrong";
            return (
              <button key={x.questionId} onClick={() => go(i)} aria-label={`Question ${i + 1}, ${state}`}
                aria-current={i === index ? "step" : undefined}
                className={`tap h-8 w-8 rounded-full border-2 text-xs font-black sm:h-9 sm:w-9 sm:text-sm ${!a ? "border-indigo-200 bg-white text-indigo-700"
                    : a.isCorrect ? "border-emerald-500 bg-emerald-100 text-emerald-800"
                      : "border-rose-400 bg-rose-100 text-rose-800"
                  } ${i === index ? "ring-2 ring-indigo-300 sm:ring-4" : ""}`}>
                {i + 1}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="card flex flex-col gap-2.5 p-3 sm:gap-5 sm:p-6">
        {q.backdrop && (
          <div className="relative -mx-3 -mt-3 h-16 overflow-hidden rounded-t-[1.1rem] bg-indigo-100 sm:-mx-6 sm:-mt-6 sm:h-40 sm:rounded-t-3xl">
            {/* Decorative topic photo. It is hidden from screen readers. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={q.backdrop.path} src={q.backdrop.path} alt="" className="h-full w-full object-cover object-[50%_30%]" decoding="async" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" />
            <p className="absolute bottom-1 left-3 right-24 truncate text-sm font-black text-white drop-shadow sm:bottom-3 sm:left-6 sm:text-xl">
              {q.topicName}
            </p>
            <PhotoCreditLink photo={q.backdrop} className="absolute bottom-1.5 right-2 max-w-[45%] truncate rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-white/90" />
          </div>
        )}
        <div className="flex items-start gap-3">
          {q.emoji && <span className="text-3xl sm:text-5xl" aria-hidden>{q.emoji}</span>}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-600 sm:text-sm">{q.topicName}</p>
            <h1 className="text-lg font-black leading-snug sm:text-2xl">{q.text}</h1>
          </div>
        </div>

        {q.image && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={q.image.path} src={q.image.path} alt={q.image.alt} className="max-h-32 w-full rounded-xl object-cover sm:max-h-56 sm:rounded-2xl" decoding="async" />
            <figcaption className="mt-1 text-[11px] text-indigo-900/50">
              <PhotoCreditLink photo={q.image} />
            </figcaption>
          </figure>
        )}

        <div className="grid gap-1.5 sm:gap-3" role="group" aria-label="Answer choices">
          {q.options.map((opt, i) => {
            const picked = feedback?.selectedIndex === i;
            const isRight = feedback?.correctIndex === i;
            let style = "border-indigo-100 bg-white hover:border-indigo-400 hover:bg-indigo-50";
            if (feedback) {
              if (isRight) style = "border-emerald-500 bg-emerald-50";
              else if (picked) style = "border-rose-500 bg-rose-50";
              else style = "border-indigo-100 bg-white opacity-60";
            }
            return (
              <button key={i} onClick={() => choose(i)} disabled={!!feedback || busy}
                className={`flex items-center gap-2 rounded-xl border-2 px-2 py-1.5 text-left text-base font-bold transition sm:gap-3 sm:rounded-2xl sm:p-4 sm:text-lg ${style}`}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm text-indigo-700 sm:h-9 sm:w-9 sm:text-base">
                  {String.fromCharCode(65 + i)}
                </span>
                <span className="flex-1">{opt}</span>
                {feedback && isRight && <span aria-label="Correct answer">✅</span>}
                {feedback && picked && !isRight && <span aria-label="Your answer, incorrect">❌</span>}
              </button>
            );
          })}
        </div>

        {!feedback && (
          <div className="mt-2 sm:mt-1">
            {hintText[q.questionId] ? (
              <p className="rounded-xl bg-amber-50 p-2 text-sm font-semibold text-amber-900 sm:p-3 sm:text-base">💡 Hint: {hintText[q.questionId]}</p>
            ) : hints > 0 ? (
              <button className="tap -mx-1 inline-block px-1 py-1 font-bold text-indigo-700 underline" onClick={askHint} disabled={busy}>
                💡 Use a hint ({hints} left)
              </button>
            ) : (
              <p className="font-semibold text-indigo-900/60">
                💡 No hints left. Win medals to earn more: 🥇 +3, 🥈 +2, 🥉 +1.
              </p>
            )}
          </div>
        )}

        {feedback && (
          <div role="status" className={`rounded-xl p-2.5 sm:rounded-2xl sm:p-4 ${feedback.isCorrect ? "bg-emerald-50" : "bg-rose-50"}`}>
            <p className="text-base font-black sm:text-xl">{feedback.isCorrect ? "🎉 Correct! Well done!" : "Not quite. Here's why:"}</p>
            <p className="mt-0.5 text-sm sm:mt-1 sm:text-lg">{feedback.explanation}</p>
          </div>
        )}

        {error && <p role="alert" className="font-semibold text-rose-700">{error}</p>}

        {confirmFinish && (
          <div role="alertdialog" aria-label="Finish the quiz?" className="rounded-2xl bg-amber-50 p-4">
            <p className="font-black">
              You have {skippedIdx.length} unanswered {skippedIdx.length === 1 ? "question" : "questions"}.
            </p>
            <p className="mt-1">If you finish now they will score no points. You can still go back and answer them.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn btn-ghost" onClick={() => go(skippedIdx[0])} disabled={busy}>Go back to answer</button>
              <button className="btn" onClick={finish} disabled={busy}>Finish anyway</button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <button className="btn btn-ghost" onClick={() => go(index - 1)} disabled={index === 0 || busy}>
            ◀ Previous
          </button>
          <div className="flex flex-wrap justify-end gap-2">
            {(isLast || allAnswered) && !confirmFinish && (
              <button className={isLast ? "btn" : "btn btn-ghost"} onClick={tryFinish} disabled={busy}>
                {allAnswered ? "See my results 🏆" : "Finish quiz 🏁"}
              </button>
            )}
            {!isLast && (
              <button className={feedback ? "btn" : "btn btn-ghost"} onClick={() => go(index + 1)} disabled={busy}>
                {feedback ? "Next ▶" : "Skip ⏭"}
              </button>
            )}
          </div>
        </div>
      </div>
      <p className="hidden text-center font-bold text-indigo-900/60 sm:block sm:text-base">
        Correct so far: {correctSoFar} · Answered: {answeredCount} of {total}
      </p>
    </div>
  );
}
