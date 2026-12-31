import { notFound, redirect } from "next/navigation";
import { getCurrentKid } from "@/lib/auth";
import { getQuiz, HttpError } from "@/lib/quiz-service";
import QuizPlayer from "@/components/QuizPlayer";

export const dynamic = "force-dynamic";

export default async function QuizPage({ params }: { params: Promise<{ id: string }> }) {
  const kid = await getCurrentKid();
  if (!kid) redirect("/");
  const { id } = await params;
  try {
    const quiz = await getQuiz(kid.id, id);
    if (quiz.completed) redirect(`/results/${id}`);
    return <QuizPlayer quiz={quiz} hintsAvailable={kid.hints} />;
  } catch (e) {
    if (e instanceof HttpError && e.status === 404) notFound();
    throw e;
  }
}
