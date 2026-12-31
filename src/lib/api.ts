import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { getCurrentKid, type Kid } from "./auth";
import { HttpError } from "./quiz-service";

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

/** Wrap a handler so thrown errors become tidy JSON responses. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    if (err instanceof ZodError) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of err.issues) fieldErrors[issue.path.join(".") || "form"] ??= issue.message;
      return json({ error: Object.values(fieldErrors)[0] ?? "Invalid input", fieldErrors }, 400);
    }
    if (typeof err === "object" && err && "code" in err && (err as { code: string }).code === "23505") {
      return json({ error: "That username is already taken", fieldErrors: { username: "That username is already taken" } }, 409);
    }
    console.error(err);
    return json({ error: "Something went wrong" }, 500);
  }
}

export async function requireKid(): Promise<Kid> {
  const kid = await getCurrentKid();
  if (!kid) throw new HttpError(401, "Please sign in");
  return kid;
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Invalid request body");
  }
}
