/**
 * Pure quiz logic: no database or framework imports, so it is easy to test.
 */

export type Difficulty = "easy" | "medium" | "hard";

export const QUIZ_LENGTH = 10;
/** Minimum answered questions in a topic before we trust its accuracy. */
export const MIN_EVIDENCE = 4;

export const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard"];

/** What the child sees: Low, Medium, High. */
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: "Low", medium: "Medium", hard: "High" };
export const DIFFICULTY_ICON: Record<Difficulty, string> = { easy: "🟢", medium: "🟡", hard: "🔴" };

export function isDifficulty(v: unknown): v is Difficulty {
  return v === "easy" || v === "medium" || v === "hard";
}

/** Suggested starting level. The child can always pick any level. */
export function defaultDifficulty(age: number): Difficulty {
  return age <= 9 ? "easy" : "medium";
}

export function nextDifficulty(d: Difficulty): Difficulty | null {
  return d === "easy" ? "medium" : d === "medium" ? "hard" : null;
}

export function previousDifficulty(d: Difficulty): Difficulty | null {
  return d === "hard" ? "medium" : d === "medium" ? "easy" : null;
}

export function ageFromDob(dob: Date, today = new Date()): number {
  let age = today.getFullYear() - dob.getFullYear();
  const beforeBirthday =
    today.getMonth() < dob.getMonth() || (today.getMonth() === dob.getMonth() && today.getDate() < dob.getDate());
  if (beforeBirthday) age -= 1;
  return age;
}

// ---- Scoring ---------------------------------------------------------------

export type Level = "Excellent understanding" | "Good understanding" | "Developing" | "Needs more practice";

export function levelFor(accuracyPct: number): Level {
  if (accuracyPct >= 85) return "Excellent understanding";
  if (accuracyPct >= 70) return "Good understanding";
  if (accuracyPct >= 50) return "Developing";
  return "Needs more practice";
}

export function accuracyPct(correct: number, attempted: number): number {
  return attempted === 0 ? 0 : Math.round((correct / attempted) * 100);
}

// ---- Medals and hints ------------------------------------------------------

export type Medal = "gold" | "silver" | "bronze" | "none";

export const MEDAL_ICON: Record<Medal, string> = { gold: "🥇", silver: "🥈", bronze: "🥉", none: "" };
export const MEDAL_LABEL: Record<Medal, string> = {
  gold: "Gold medal",
  silver: "Silver medal",
  bronze: "Bronze medal",
  none: "No medal this time",
};

/** Hints every new profile starts with. */
export const STARTING_HINTS = 2;

/** Hints earned for finishing a quiz with each medal. */
export const HINT_REWARD: Record<Medal, number> = { gold: 3, silver: 2, bronze: 1, none: 0 };

/** Gold: 9 or more correct. Silver: 7 or more. Bronze: 5 or more. Otherwise none. */
export function medalFor(correct: number): Medal {
  if (correct >= 9) return "gold";
  if (correct >= 7) return "silver";
  if (correct >= 5) return "bronze";
  return "none";
}

const MEDAL_RANK: Record<Medal, number> = { none: 0, bronze: 1, silver: 2, gold: 3 };

export function bestMedal(medals: (Medal | null)[]): Medal | null {
  let best: Medal | null = null;
  for (const m of medals) {
    if (m && (best === null || MEDAL_RANK[m] > MEDAL_RANK[best])) best = m;
  }
  return best;
}

// ---- Selection -------------------------------------------------------------

export type TopicStat = { attempted: number; correct: number };

/** Weak topics get more questions. Topics with too little evidence get a neutral weight. */
export function topicWeight(stat?: TopicStat): number {
  if (!stat || stat.attempted < MIN_EVIDENCE) return 1.2;
  return 1 + (1 - stat.correct / stat.attempted) * 1.5;
}

/** Split `total` questions over topics by weight, never exceeding what each topic can supply. */
export function allocate(
  topics: { id: number; weight: number; available: number }[],
  total: number,
): Map<number, number> {
  const result = new Map<number, number>(topics.map((t) => [t.id, 0]));
  const open = topics.filter((t) => t.available > 0);
  let remaining = Math.min(
    total,
    open.reduce((s, t) => s + t.available, 0),
  );

  // Give each topic one question first so every topic is covered when possible.
  for (const t of open) {
    if (remaining === 0) break;
    result.set(t.id, 1);
    remaining -= 1;
  }

  while (remaining > 0) {
    const candidates = open.filter((t) => result.get(t.id)! < t.available);
    if (candidates.length === 0) break;
    const weightSum = candidates.reduce((s, t) => s + t.weight, 0);
    // Largest-deficit rule: give the next question to the topic furthest below its fair share.
    const given = [...result.values()].reduce((a, b) => a + b, 0) + 1;
    let best = candidates[0];
    let bestGap = -Infinity;
    for (const t of candidates) {
      const gap = (t.weight / weightSum) * given - result.get(t.id)!;
      if (gap > bestGap) {
        bestGap = gap;
        best = t;
      }
    }
    result.set(best.id, result.get(best.id)! + 1);
    remaining -= 1;
  }
  return result;
}

export type Candidate = { id: number; topicId: number };

export function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Shuffle answer choices and return where the correct one ended up.
 * True/false questions keep their natural order.
 */
export function shuffleOptions(
  options: string[],
  correctIndex: number,
  type: "single_choice" | "true_false",
  rng: () => number = Math.random,
): { options: string[]; correctIndex: number } {
  if (type === "true_false") return { options, correctIndex };
  const order = shuffle(
    options.map((_, i) => i),
    rng,
  );
  return { options: order.map((i) => options[i]), correctIndex: order.indexOf(correctIndex) };
}

/**
 * Choose questions for a quiz. `candidates` are already limited to the chosen subject and level.
 * - `stats`: this kid's recent accuracy per topic. Weak topics get more questions.
 * - `lastSeen`: question id to the time (ms) it was last shown; absent means never seen.
 * Within a topic, unseen questions come first, then the least recently seen. Ties are random,
 * and the final order is shuffled, so each attempt differs.
 */
export function pickQuestions(args: {
  candidates: Candidate[];
  stats: Map<number, TopicStat>;
  lastSeen: Map<number, number>;
  total?: number;
  rng?: () => number;
}): Candidate[] {
  const { candidates, stats, lastSeen, total = QUIZ_LENGTH, rng = Math.random } = args;
  const byTopic = new Map<number, Candidate[]>();
  for (const c of candidates) byTopic.set(c.topicId, [...(byTopic.get(c.topicId) ?? []), c]);

  const topics = [...byTopic.entries()].map(([id, list]) => ({
    id,
    weight: topicWeight(stats.get(id)),
    available: list.length,
  }));
  const counts = allocate(topics, total);

  const chosen: Candidate[] = [];
  for (const [topicId, list] of byTopic) {
    const n = counts.get(topicId) ?? 0;
    const ranked = shuffle(list, rng).sort((a, b) => {
      const seenA = lastSeen.has(a.id) ? 1 : 0;
      const seenB = lastSeen.has(b.id) ? 1 : 0;
      if (seenA !== seenB) return seenA - seenB; // unseen first
      if (seenA === 1) return lastSeen.get(a.id)! - lastSeen.get(b.id)!;
      return 0;
    });
    chosen.push(...ranked.slice(0, n));
  }
  return shuffle(chosen, rng);
}

// ---- Report ----------------------------------------------------------------

export type ReportResponse = {
  topicId: number;
  topicName: string;
  isCorrect: boolean;
  /** False when the child skipped the question. Skipped questions score no points. */
  answered?: boolean;
};

export type TopicResult = {
  topicId: number;
  topicName: string;
  /** Questions of this topic in the quiz, including skipped ones. */
  attempted: number;
  correct: number;
  pct: number;
  level: Level;
};

export type QuizReport = {
  /** Questions in the quiz, including skipped ones. */
  attempted: number;
  correct: number;
  /** Answered, but wrong. */
  incorrect: number;
  skipped: number;
  score: number;
  level: Level;
  medal: Medal;
  headline: string;
  topics: TopicResult[];
  strengths: string[];
  toImprove: string[];
  nextMission: string;
};

export function buildReport(responses: ReportResponse[], subjectName: string, difficulty: Difficulty): QuizReport {
  const attempted = responses.length;
  const correct = responses.filter((r) => r.isCorrect).length;
  const skipped = responses.filter((r) => r.answered === false).length;
  const score = accuracyPct(correct, attempted);
  const medal = medalFor(correct);

  const map = new Map<number, TopicResult>();
  for (const r of responses) {
    const t = map.get(r.topicId) ?? {
      topicId: r.topicId,
      topicName: r.topicName,
      attempted: 0,
      correct: 0,
      pct: 0,
      level: "Needs more practice" as Level,
    };
    t.attempted += 1;
    if (r.isCorrect) t.correct += 1;
    map.set(r.topicId, t);
  }
  const topics = [...map.values()].map((t) => {
    const pct = accuracyPct(t.correct, t.attempted);
    return { ...t, pct, level: levelFor(pct) };
  });
  topics.sort((a, b) => b.pct - a.pct || a.topicName.localeCompare(b.topicName));

  const strengths = topics.filter((t) => t.pct >= 85).map((t) => t.topicName);
  const toImprove = topics.filter((t) => t.pct < 70).map((t) => t.topicName);

  const weakest = [...topics].sort((a, b) => a.pct - b.pct)[0];
  const up = nextDifficulty(difficulty);
  const down = previousDifficulty(difficulty);
  let nextMission: string;
  if (medal === "gold" && up) {
    nextMission = `Gold medal! You are ready for the ${DIFFICULTY_LABEL[up]} level in ${subjectName}.`;
  } else if (medal === "gold") {
    nextMission = `Gold medal at the highest level! Try another subject, or beat your score in ${subjectName}.`;
  } else if (medal === "none" && down) {
    nextMission = `Build your confidence with the ${DIFFICULTY_LABEL[down]} level in ${subjectName}, then come back stronger.`;
  } else if (toImprove.length > 0 && weakest) {
    nextMission = `Take another ${subjectName} quiz. It will include more questions on ${weakest.topicName}.`;
  } else {
    nextMission = `Keep going! Take another ${subjectName} quiz to try new questions.`;
  }

  const headline =
    score >= 85 ? "Fantastic work!" : score >= 70 ? "Great job!" : score >= 50 ? "Good effort!" : "Nice try, keep practising!";

  return {
    attempted,
    correct,
    incorrect: attempted - correct - skipped,
    skipped,
    score,
    level: levelFor(score),
    medal,
    headline,
    topics,
    strengths,
    toImprove,
    nextMission,
  };
}

export type TopicStatus = "Strong" | "Improving" | "Needs practice" | "Not enough data";

export function topicStatus(stat: TopicStat): TopicStatus {
  if (stat.attempted < MIN_EVIDENCE) return "Not enough data";
  const acc = stat.correct / stat.attempted;
  if (acc >= 0.85) return "Strong";
  if (acc >= 0.5) return "Improving";
  return "Needs practice";
}
