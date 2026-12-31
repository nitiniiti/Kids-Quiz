import { pool, query } from "./db";
import {
  accuracyPct,
  bestMedal,
  buildReport,
  HINT_REWARD,
  medalFor,
  pickQuestions,
  shuffleOptions,
  topicStatus,
  type Candidate,
  type Difficulty,
  type Medal,
  type QuizReport,
  type TopicStat,
  type TopicStatus,
} from "./engine";
import type { Kid } from "./auth";
import type { CategoryId } from "./categories";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const RECENT_WINDOW = 12; // answers per topic used for recommendations
const RESUME_WINDOW_HOURS = 24;

export type Subject = { id: number; slug: string; name: string; emoji: string; blurb: string; category: CategoryId };

export async function listSubjects(): Promise<Subject[]> {
  // Questions must exist for a subject to be shown.
  return query<Subject>(
    `SELECT s.id, s.slug, s.name, s.emoji, s.blurb, s.category
       FROM subject s
      WHERE EXISTS (SELECT 1 FROM question q WHERE q.subject_id = s.id AND q.is_active)
      ORDER BY s.sort_order, s.id`,
  );
}

/** A photo and the credit its licence requires. */
export type PhotoCredit = {
  path: string;
  alt: string;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
};

/** Stored with each quiz question so later edits to the question bank never change history. */
type Snapshot = {
  text: string;
  options: string[]; // already shuffled for this attempt
  correctIndex: number; // index into the shuffled options
  explanation: string;
  hint: string;
  emoji: string | null;
  type: "single_choice" | "true_false";
  difficulty: Difficulty;
  topicName: string;
  /** Photo for this question, and the topic's banner photo. Both are optional. */
  image?: PhotoCredit | null;
  backdrop?: PhotoCredit | null;
};

export type QuizQuestion = {
  questionId: number;
  position: number;
  text: string;
  options: string[];
  /** Only present once the child has spent a hint on this question. */
  hint: string | null;
  emoji: string | null;
  type: "single_choice" | "true_false";
  topicName: string;
  image: PhotoCredit | null;
  backdrop: PhotoCredit | null;
  answered: null | { selectedIndex: number; isCorrect: boolean; correctIndex: number; explanation: string };
};

export type QuizView = {
  id: string;
  difficulty: Difficulty;
  subject: { slug: string; name: string; emoji: string };
  completed: boolean;
  questions: QuizQuestion[];
};

async function topicStatsFor(kidId: string, subjectId: number): Promise<Map<number, TopicStat>> {
  const rows = await query<{ topic_id: number; attempted: string; correct: string }>(
    `SELECT topic_id, count(*) AS attempted, count(*) FILTER (WHERE is_correct) AS correct
       FROM (
         SELECT r.topic_id, r.is_correct,
                row_number() OVER (PARTITION BY r.topic_id ORDER BY r.answered_at DESC) AS rn
           FROM quiz_response r
           JOIN quiz_attempt a ON a.id = r.attempt_id
          WHERE a.kid_id = $1 AND a.subject_id = $2 AND r.answered_at IS NOT NULL
       ) x
      WHERE rn <= $3
      GROUP BY topic_id`,
    [kidId, subjectId, RECENT_WINDOW],
  );
  return new Map(rows.map((r) => [r.topic_id, { attempted: Number(r.attempted), correct: Number(r.correct) }]));
}

export async function createQuiz(kid: Kid, subjectSlug: string, difficulty: Difficulty): Promise<string> {
  const subjects = await query<{ id: number }>("SELECT id FROM subject WHERE slug = $1", [subjectSlug]);
  const subjectId = subjects[0]?.id;
  if (!subjectId) throw new HttpError(404, "Subject not found");

  // Pick up where the child left off instead of piling up abandoned attempts.
  const open = await query<{ id: string }>(
    `SELECT id FROM quiz_attempt
      WHERE kid_id = $1 AND subject_id = $2 AND difficulty = $3 AND completed_at IS NULL
        AND started_at > now() - ($4 || ' hours')::interval
      ORDER BY started_at DESC LIMIT 1`,
    [kid.id, subjectId, difficulty, String(RESUME_WINDOW_HOURS)],
  );
  if (open[0]) return open[0].id;

  // The chosen level decides which questions are eligible. Age only suggests a starting level.
  const candidateRows = await query<{ id: number; topic_id: number }>(
    `SELECT id, topic_id FROM question WHERE subject_id = $1 AND difficulty = $2 AND is_active`,
    [subjectId, difficulty],
  );
  const candidates: Candidate[] = candidateRows.map((r) => ({ id: r.id, topicId: r.topic_id }));
  if (candidates.length === 0) throw new HttpError(409, "No questions are available for this subject and level yet.");

  const seenRows = await query<{ question_id: number; last_seen: Date }>(
    `SELECT r.question_id, max(a.started_at) AS last_seen
       FROM quiz_response r JOIN quiz_attempt a ON a.id = r.attempt_id
      WHERE a.kid_id = $1 GROUP BY r.question_id`,
    [kid.id],
  );
  const lastSeen = new Map(seenRows.map((r) => [r.question_id, new Date(r.last_seen).getTime()]));
  const stats = await topicStatsFor(kid.id, subjectId);

  const picked = pickQuestions({ candidates, stats, lastSeen });

  const full = await query<{
    id: number; topic_id: number; version: number; question_text: string; options: string[];
    correct_index: number; explanation: string; hint: string; emoji: string | null;
    question_type: "single_choice" | "true_false"; difficulty: Difficulty; topic_name: string;
    image: PhotoCredit | null; hide_backdrop: boolean; topic_image: PhotoCredit | null;
  }>(
    `SELECT q.id, q.topic_id, q.version, q.question_text, q.options, q.correct_index, q.explanation,
            q.hint, q.emoji, q.question_type, q.difficulty, t.name AS topic_name,
            q.image, q.hide_backdrop, t.image AS topic_image
       FROM question q JOIN topic t ON t.id = q.topic_id
      WHERE q.id = ANY($1::int[])`,
    [picked.map((p) => p.id)],
  );
  const byId = new Map(full.map((q) => [q.id, q]));

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const attempt = await client.query<{ id: string }>(
      `INSERT INTO quiz_attempt (kid_id, subject_id, age_at_attempt, total_questions, difficulty)
       VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [kid.id, subjectId, kid.age, picked.length, difficulty],
    );
    const attemptId = attempt.rows[0].id;
    for (const [i, p] of picked.entries()) {
      const q = byId.get(p.id)!;
      const shuffled = shuffleOptions(q.options, q.correct_index, q.question_type);
      const snapshot: Snapshot = {
        text: q.question_text,
        options: shuffled.options,
        correctIndex: shuffled.correctIndex,
        explanation: q.explanation,
        hint: q.hint,
        emoji: q.emoji,
        type: q.question_type,
        difficulty: q.difficulty,
        topicName: q.topic_name,
        image: q.image,
        backdrop: q.hide_backdrop ? null : q.topic_image,
      };
      await client.query(
        `INSERT INTO quiz_response (attempt_id, position, question_id, topic_id, question_version, snapshot)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb)`,
        [attemptId, i + 1, q.id, q.topic_id, q.version, JSON.stringify(snapshot)],
      );
    }
    await client.query("COMMIT");
    return attemptId;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

type ResponseRow = {
  question_id: number;
  position: number;
  topic_id: number;
  snapshot: Snapshot;
  selected_index: number | null;
  is_correct: boolean | null;
  hint_used: boolean;
};

type AttemptRow = {
  id: string;
  subject_id: number;
  completed_at: Date | null;
  total_questions: number;
  slug: string;
  name: string;
  emoji: string;
  category: CategoryId;
  score: string | null;
  difficulty: Difficulty;
  medal: Medal | null;
  hints_awarded: number;
};

async function loadAttempt(kidId: string, attemptId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) throw new HttpError(404, "Quiz not found");
  const attempts = await query<AttemptRow>(
    `SELECT a.id, a.subject_id, a.completed_at, a.total_questions, a.score, a.difficulty, a.medal,
            a.hints_awarded, s.slug, s.name, s.emoji, s.category
       FROM quiz_attempt a JOIN subject s ON s.id = a.subject_id
      WHERE a.id = $1 AND a.kid_id = $2`,
    [attemptId, kidId],
  );
  const attempt = attempts[0];
  if (!attempt) throw new HttpError(404, "Quiz not found");
  const responses = await query<ResponseRow>(
    `SELECT question_id, position, topic_id, snapshot, selected_index, is_correct, hint_used
       FROM quiz_response WHERE attempt_id = $1 ORDER BY position`,
    [attemptId],
  );
  return { attempt, responses };
}

export async function getQuiz(kidId: string, attemptId: string): Promise<QuizView> {
  const { attempt, responses } = await loadAttempt(kidId, attemptId);
  return {
    id: attempt.id,
    difficulty: attempt.difficulty,
    subject: { slug: attempt.slug, name: attempt.name, emoji: attempt.emoji },
    completed: attempt.completed_at !== null,
    questions: responses.map((r) => ({
      questionId: r.question_id,
      position: r.position,
      text: r.snapshot.text,
      options: r.snapshot.options,
      hint: r.hint_used ? r.snapshot.hint : null,
      emoji: r.snapshot.emoji,
      type: r.snapshot.type,
      topicName: r.snapshot.topicName,
      image: r.snapshot.image ?? null,
      backdrop: r.snapshot.backdrop ?? null,
      answered:
        r.selected_index === null
          ? null
          : {
            selectedIndex: r.selected_index,
            isCorrect: r.is_correct === true,
            correctIndex: r.snapshot.correctIndex,
            explanation: r.snapshot.explanation,
          },
    })),
  };
}

export type AnswerFeedback = { isCorrect: boolean; correctIndex: number; explanation: string };

export async function submitAnswer(
  kidId: string,
  attemptId: string,
  input: { questionId: number; selectedIndex: number; timeTakenSeconds?: number },
): Promise<AnswerFeedback> {
  const { attempt, responses } = await loadAttempt(kidId, attemptId);
  if (attempt.completed_at) throw new HttpError(409, "This quiz is already finished");
  const row = responses.find((r) => r.question_id === input.questionId);
  if (!row) throw new HttpError(404, "That question is not part of this quiz");
  const { snapshot } = row;
  if (input.selectedIndex >= snapshot.options.length) throw new HttpError(400, "Invalid answer choice");

  // Answers are final: repeat submissions return the stored result.
  if (row.selected_index !== null) {
    return { isCorrect: row.is_correct === true, correctIndex: snapshot.correctIndex, explanation: snapshot.explanation };
  }
  const isCorrect = input.selectedIndex === snapshot.correctIndex;
  await query(
    `UPDATE quiz_response
        SET selected_index = $3, is_correct = $4, time_taken_seconds = $5, answered_at = now()
      WHERE attempt_id = $1 AND question_id = $2 AND selected_index IS NULL`,
    [attemptId, input.questionId, input.selectedIndex, isCorrect, input.timeTakenSeconds ?? null],
  );
  return { isCorrect, correctIndex: snapshot.correctIndex, explanation: snapshot.explanation };
}

/**
 * Spend one hint on a question. The hint text is only released here, and the balance is checked
 * and reduced in the same transaction. Asking again for the same question is free.
 */
export async function spendHint(
  kidId: string,
  attemptId: string,
  questionId: number,
): Promise<{ hint: string; hintsLeft: number }> {
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) throw new HttpError(404, "Quiz not found");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const rows = await client.query<{ snapshot: Snapshot; hint_used: boolean; selected_index: number | null; completed_at: Date | null }>(
      `SELECT r.snapshot, r.hint_used, r.selected_index, a.completed_at
         FROM quiz_response r JOIN quiz_attempt a ON a.id = r.attempt_id
        WHERE r.attempt_id = $1 AND r.question_id = $2 AND a.kid_id = $3
        FOR UPDATE OF r`,
      [attemptId, questionId, kidId],
    );
    const row = rows.rows[0];
    if (!row) throw new HttpError(404, "That question is not part of this quiz");
    if (row.completed_at || row.selected_index !== null) throw new HttpError(409, "This question is already answered");

    if (row.hint_used) {
      const bal = await client.query<{ hints_available: number }>("SELECT hints_available FROM kid_profile WHERE id = $1", [kidId]);
      await client.query("COMMIT");
      return { hint: row.snapshot.hint, hintsLeft: bal.rows[0].hints_available };
    }

    const spent = await client.query<{ hints_available: number }>(
      "UPDATE kid_profile SET hints_available = hints_available - 1 WHERE id = $1 AND hints_available > 0 RETURNING hints_available",
      [kidId],
    );
    if (spent.rowCount === 0) throw new HttpError(409, "You have no hints left. Win medals to earn more!");
    await client.query("UPDATE quiz_response SET hint_used = TRUE WHERE attempt_id = $1 AND question_id = $2", [attemptId, questionId]);
    await client.query("COMMIT");
    return { hint: row.snapshot.hint, hintsLeft: spent.rows[0].hints_available };
  } catch (e) {
    await client.query("ROLLBACK").catch(() => { });
    throw e;
  } finally {
    client.release();
  }
}

export async function completeQuiz(kidId: string, attemptId: string): Promise<{ medal: Medal; hintsAwarded: number }> {
  const { attempt, responses } = await loadAttempt(kidId, attemptId);
  if (attempt.completed_at) return { medal: attempt.medal ?? "none", hintsAwarded: attempt.hints_awarded };
  // Questions left unanswered (skipped) earn no points. They do not block finishing.
  const correct = responses.filter((r) => r.is_correct).length;
  const medal = medalFor(correct);
  const reward = HINT_REWARD[medal];

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // The completed_at IS NULL guard makes the reward happen at most once per quiz.
    const done = await client.query(
      `UPDATE quiz_attempt
          SET correct_answers = $2, score = $3, medal = $4, hints_awarded = $5, completed_at = now()
        WHERE id = $1 AND kid_id = $6 AND completed_at IS NULL`,
      [attemptId, correct, accuracyPct(correct, responses.length), medal, reward, kidId],
    );
    if (done.rowCount === 1 && reward > 0) {
      await client.query("UPDATE kid_profile SET hints_available = hints_available + $2 WHERE id = $1", [kidId, reward]);
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK").catch(() => { });
    throw e;
  } finally {
    client.release();
  }
  return { medal, hintsAwarded: reward };
}

export type ReviewItem = {
  position: number;
  text: string;
  topicName: string;
  options: string[];
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  explanation: string;
};

export type ReportView = {
  id: string;
  difficulty: Difficulty;
  hintsAwarded: number;
  subject: { slug: string; name: string; emoji: string; category: CategoryId };
  report: QuizReport;
  review: ReviewItem[];
};

export async function getReport(kidId: string, attemptId: string): Promise<ReportView> {
  const { attempt, responses } = await loadAttempt(kidId, attemptId);
  if (!attempt.completed_at) throw new HttpError(409, "This quiz is not finished yet");
  const report = buildReport(
    responses.map((r) => ({
      topicId: r.topic_id,
      topicName: r.snapshot.topicName,
      isCorrect: r.is_correct === true,
      answered: r.selected_index !== null,
    })),
    attempt.name,
    attempt.difficulty,
  );
  const review: ReviewItem[] = responses.map((r) => ({
    position: r.position,
    text: r.snapshot.text,
    topicName: r.snapshot.topicName,
    options: r.snapshot.options,
    selectedIndex: r.selected_index ?? -1,
    correctIndex: r.snapshot.correctIndex,
    isCorrect: r.is_correct === true,
    explanation: r.snapshot.explanation,
  }));
  return {
    id: attempt.id,
    difficulty: attempt.difficulty,
    hintsAwarded: attempt.hints_awarded,
    subject: { slug: attempt.slug, name: attempt.name, emoji: attempt.emoji, category: attempt.category },
    report,
    review,
  };
}

/** Every photo used in the app, once each, for the credits page. */
export async function listPhotoCredits(): Promise<PhotoCredit[]> {
  const rows = await query<{ image: PhotoCredit }>(
    `SELECT image FROM topic WHERE image IS NOT NULL
     UNION ALL SELECT image FROM question WHERE image IS NOT NULL AND is_active`,
  );
  const seen = new Map<string, PhotoCredit>();
  for (const r of rows) seen.set(r.image.path, r.image);
  return [...seen.values()].sort((a, b) => a.title.localeCompare(b.title));
}

export type TakenLevels = Partial<Record<Difficulty, Medal>>;

/** For each subject slug: the best medal the child has earned at each level they have finished. */
export async function getTakenLevels(kidId: string): Promise<Record<string, TakenLevels>> {
  const rows = await query<{ slug: string; difficulty: Difficulty; medal: Medal | null }>(
    `SELECT s.slug, a.difficulty, a.medal
       FROM quiz_attempt a JOIN subject s ON s.id = a.subject_id
      WHERE a.kid_id = $1 AND a.completed_at IS NOT NULL`,
    [kidId],
  );
  const grouped = new Map<string, Medal[]>();
  for (const r of rows) {
    const key = `${r.slug}|${r.difficulty}`;
    grouped.set(key, [...(grouped.get(key) ?? []), r.medal ?? "none"]);
  }
  const out: Record<string, TakenLevels> = {};
  for (const [key, medals] of grouped) {
    const [slug, difficulty] = key.split("|") as [string, Difficulty];
    (out[slug] ??= {})[difficulty] = bestMedal(medals) ?? "none";
  }
  return out;
}

export type ProgressView = {
  totalQuizzes: number;
  overallAccuracy: number | null;
  medals: Record<Medal, number>;
  subjects: {
    slug: string;
    name: string;
    emoji: string;
    quizzes: number;
    averageScore: number | null;
    latestScore: number | null;
    bestMedal: Medal | null;
    topics: { name: string; attempted: number; correct: number; pct: number | null; status: TopicStatus }[];
  }[];
  history: {
    id: string;
    subjectName: string;
    emoji: string;
    difficulty: Difficulty;
    medal: Medal | null;
    score: number;
    correct: number;
    total: number;
    completedAt: string;
  }[];
};

export async function getProgress(kidId: string): Promise<ProgressView> {
  const subjects = await listSubjects();
  const attempts = await query<{
    id: string; slug: string; name: string; emoji: string; score: string; correct_answers: number;
    total_questions: number; completed_at: Date; difficulty: Difficulty; medal: Medal | null;
  }>(
    `SELECT a.id, s.slug, s.name, s.emoji, a.score, a.correct_answers, a.total_questions, a.completed_at,
            a.difficulty, a.medal
       FROM quiz_attempt a JOIN subject s ON s.id = a.subject_id
      WHERE a.kid_id = $1 AND a.completed_at IS NOT NULL
      ORDER BY a.completed_at DESC`,
    [kidId],
  );
  const topicRows = await query<{ subject_id: number; topic_id: number; topic_name: string; attempted: string; correct: string }>(
    `SELECT x.subject_id, x.topic_id, t.name AS topic_name, count(*) AS attempted,
            count(*) FILTER (WHERE x.is_correct) AS correct
       FROM (
         SELECT a.subject_id, r.topic_id, r.is_correct,
                row_number() OVER (PARTITION BY r.topic_id ORDER BY r.answered_at DESC) AS rn
           FROM quiz_response r JOIN quiz_attempt a ON a.id = r.attempt_id
          WHERE a.kid_id = $1 AND r.answered_at IS NOT NULL
       ) x JOIN topic t ON t.id = x.topic_id
      WHERE x.rn <= $2
      GROUP BY x.subject_id, x.topic_id, t.name
      ORDER BY t.name`,
    [kidId, RECENT_WINDOW],
  );

  const totalCorrect = attempts.reduce((s, a) => s + a.correct_answers, 0);
  const totalQuestions = attempts.reduce((s, a) => s + a.total_questions, 0);
  const medals: Record<Medal, number> = { gold: 0, silver: 0, bronze: 0, none: 0 };
  for (const a of attempts) if (a.medal) medals[a.medal] += 1;

  return {
    totalQuizzes: attempts.length,
    overallAccuracy: totalQuestions ? accuracyPct(totalCorrect, totalQuestions) : null,
    medals,
    subjects: subjects.map((s) => {
      const mine = attempts.filter((a) => a.slug === s.slug);
      return {
        slug: s.slug,
        name: s.name,
        emoji: s.emoji,
        quizzes: mine.length,
        averageScore: mine.length ? Math.round(mine.reduce((sum, a) => sum + Number(a.score), 0) / mine.length) : null,
        latestScore: mine.length ? Math.round(Number(mine[0].score)) : null,
        bestMedal: bestMedal(mine.map((a) => a.medal)),
        topics: topicRows
          .filter((t) => t.subject_id === s.id)
          .map((t) => {
            const stat = { attempted: Number(t.attempted), correct: Number(t.correct) };
            return {
              name: t.topic_name,
              ...stat,
              pct: stat.attempted ? accuracyPct(stat.correct, stat.attempted) : null,
              status: topicStatus(stat),
            };
          }),
      };
    }),
    history: attempts.slice(0, 15).map((a) => ({
      id: a.id,
      subjectName: a.name,
      emoji: a.emoji,
      difficulty: a.difficulty,
      medal: a.medal,
      score: Math.round(Number(a.score)),
      correct: a.correct_answers,
      total: a.total_questions,
      completedAt: new Date(a.completed_at).toISOString(),
    })),
  };
}
