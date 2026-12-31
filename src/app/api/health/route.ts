import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Used after a deployment to confirm the app can reach its database and that the questions are loaded. */
export async function GET() {
  try {
    const rows = await query<{ questions: string; subjects: string }>(
      `SELECT (SELECT count(*) FROM question WHERE is_active) AS questions,
              (SELECT count(*) FROM subject) AS subjects`,
    );
    return NextResponse.json({ ok: true, subjects: Number(rows[0].subjects), questions: Number(rows[0].questions) });
  } catch (err) {
    console.error("Health check failed:", err);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
