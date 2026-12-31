import { handle, json, readJson, requireKid } from "@/lib/api";
import { submitAnswer } from "@/lib/quiz-service";
import { answerSchema } from "@/lib/validation";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const kid = await requireKid();
    const { id } = await ctx.params;
    const input = answerSchema.parse(await readJson(req));
    return json(await submitAnswer(kid.id, id, input));
  });
}
