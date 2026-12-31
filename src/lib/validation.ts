import { z } from "zod";
import { ageFromDob } from "./engine";

export const MIN_AGE = 3;
export const MAX_AGE = 12;

export const AVATARS = ["\u{1F9D1}\u200D\u{1F680}", "🦊", "🐼", "🦁", "🐙", "🦄", "🤖", "🐯"];

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, "Use 3 to 20 letters, numbers or underscores");

const pinSchema = z.string().regex(/^\d{4}$/, "PIN must be 4 digits");

export const createProfileSchema = z
  .object({
    name: z.string().trim().min(1, "Please enter a name").max(40),
    username: usernameSchema,
    age: z.coerce.number().int().optional(),
    dateOfBirth: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine((v) => v === undefined || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date"),
    avatar: z.string().refine((v) => AVATARS.includes(v), "Pick an avatar").default(AVATARS[0]),
    pin: z
      .string()
      .optional()
      .transform((v) => (v ? v : undefined))
      .pipe(pinSchema.optional()),
  })
  .superRefine((val, ctx) => {
    let age = val.age;
    if (val.dateOfBirth) {
      const dob = new Date(val.dateOfBirth);
      if (Number.isNaN(dob.getTime()) || dob > new Date()) {
        ctx.addIssue({ code: "custom", path: ["dateOfBirth"], message: "Use a valid date of birth" });
        return;
      }
      age = ageFromDob(dob);
    }
    if (age === undefined || Number.isNaN(age)) {
      ctx.addIssue({ code: "custom", path: ["age"], message: "Please enter an age" });
      return;
    }
    if (age < MIN_AGE || age > MAX_AGE) {
      ctx.addIssue({
        code: "custom",
        path: [val.dateOfBirth ? "dateOfBirth" : "age"],
        message: `WonderLearn is for ages ${MIN_AGE} to ${MAX_AGE} for now`,
      });
    }
  });

export const loginSchema = z.object({
  username: usernameSchema,
  pin: z.string().optional(),
});

export const startQuizSchema = z.object({ subject: z.string().min(1), difficulty: z.enum(["easy", "medium", "hard"]) });

export const answerSchema = z.object({
  questionId: z.number().int(),
  selectedIndex: z.number().int().min(0).max(5),
  timeTakenSeconds: z.number().int().min(0).max(3600).optional(),
});

export const hintSchema = z.object({ questionId: z.number().int() });
