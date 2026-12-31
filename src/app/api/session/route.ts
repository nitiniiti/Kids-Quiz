import { handle, json, readJson } from "@/lib/api";
import { endSession, startSession, verifyPin } from "@/lib/auth";
import { query } from "@/lib/db";
import { HttpError } from "@/lib/quiz-service";
import { loginSchema } from "@/lib/validation";

export async function POST(req: Request) {
  return handle(async () => {
    const input = loginSchema.parse(await readJson(req));
    const rows = await query<{ id: string; pin_hash: string | null }>(
      "SELECT id, pin_hash FROM kid_profile WHERE lower(username) = $1",
      [input.username],
    );
    const row = rows[0];
    // Same message for unknown user and wrong PIN so usernames can't be probed.
    const fail = new HttpError(401, "We couldn't find that username and PIN");
    if (!row) throw fail;
    if (row.pin_hash && !(input.pin && (await verifyPin(input.pin, row.pin_hash)))) {
      throw fail;
    }
    await startSession(row.id);
    return json({ ok: true });
  });
}

export async function DELETE() {
  return handle(async () => {
    await endSession();
    return json({ ok: true });
  });
}
