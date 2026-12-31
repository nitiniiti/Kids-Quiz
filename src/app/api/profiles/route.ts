import { handle, json, readJson } from "@/lib/api";
import { hashPin, startSession } from "@/lib/auth";
import { query } from "@/lib/db";
import { ageFromDob } from "@/lib/engine";
import { createProfileSchema } from "@/lib/validation";

export async function POST(req: Request) {
  return handle(async () => {
    const input = createProfileSchema.parse(await readJson(req));
    const age = input.dateOfBirth ? ageFromDob(new Date(input.dateOfBirth)) : input.age!;
    const pinHash = input.pin ? await hashPin(input.pin) : null;
    const rows = await query<{ id: string }>(
      `INSERT INTO kid_profile (name, username, age_years, date_of_birth, avatar, pin_hash)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [input.name, input.username, age, input.dateOfBirth ?? null, input.avatar, pinHash],
    );
    await startSession(rows[0].id);
    return json({ id: rows[0].id }, 201);
  });
}
