import { handle, json, readJson, requireKid } from "@/lib/api";
import { createQuiz } from "@/lib/quiz-service";
import { startQuizSchema } from "@/lib/validation";

export async function POST(req: Request) {
  return handle(async () => {
    const kid = await requireKid();
    const { subject, difficulty } = startQuizSchema.parse(await readJson(req));
    const id = await createQuiz(kid, subject, difficulty);
    return json({ id }, 201);
  });
}
