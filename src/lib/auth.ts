import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { query } from "./db";
import { ageFromDob } from "./engine";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = "wl_session";
const SESSION_DAYS = 30;

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 16) throw new Error("SESSION_SECRET must be set to at least 16 characters.");
  return s;
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export async function hashPin(pin: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(pin, salt, 32);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export async function verifyPin(pin: string, stored: string): Promise<boolean> {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scrypt(pin, Buffer.from(saltHex, "hex"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function startSession(kidId: string) {
  const store = await cookies();
  store.set(SESSION_COOKIE, `${kidId}.${sign(kidId)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function endSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export type Kid = {
  id: string;
  name: string;
  username: string;
  age: number;
  dateOfBirth: string | null;
  avatar: string;
  hints: number;
};

type KidRow = {
  id: string;
  name: string;
  username: string;
  age_years: number;
  date_of_birth: string | null;
  avatar: string;
  hints_available: number;
};

/** Age comes from the date of birth when we have it, otherwise from the stored age. */
export function toKid(row: KidRow): Kid {
  const age = row.date_of_birth ? ageFromDob(new Date(row.date_of_birth)) : row.age_years;
  return {
    id: row.id,
    name: row.name,
    username: row.username,
    age,
    dateOfBirth: row.date_of_birth,
    avatar: row.avatar,
    hints: row.hints_available,
  };
}

export const KID_COLUMNS = `id, name, username, age_years, to_char(date_of_birth, 'YYYY-MM-DD') AS date_of_birth, avatar, hints_available`;

export async function getCurrentKid(): Promise<Kid | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const [id, sig] = raw.split(".");
  if (!id || !sig) return null;
  const expected = sign(id);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const rows = await query<KidRow>(`SELECT ${KID_COLUMNS} FROM kid_profile WHERE id = $1`, [id]);
  return rows[0] ? toKid(rows[0]) : null;
}
