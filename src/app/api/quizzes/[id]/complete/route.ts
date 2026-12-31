import { handle, json, requireKid } from "@/lib/api";
import { completeQuiz } from "@/lib/quiz-service";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const kid = await requireKid();
    const { id } = await ctx.params;
    return json(await completeQuiz(kid.id, id));
  });
}
