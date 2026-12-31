import { handle, json, readJson, requireKid } from "@/lib/api";
import { spendHint } from "@/lib/quiz-service";
import { hintSchema } from "@/lib/validation";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const kid = await requireKid();
    const { id } = await ctx.params;
    const { questionId } = hintSchema.parse(await readJson(req));
    return json(await spendHint(kid.id, id, questionId));
  });
}
