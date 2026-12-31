import { describe, expect, it } from "vitest";
import {
  accuracyPct,
  ageFromDob,
  allocate,
  bestMedal,
  buildReport,
  defaultDifficulty,
  HINT_REWARD,
  levelFor,
  medalFor,
  pickQuestions,
  shuffleOptions,
  topicStatus,
  type Candidate,
} from "./engine";

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function bank(perTopic = 4): Candidate[] {
  const out: Candidate[] = [];
  let id = 1;
  for (let topicId = 1; topicId <= 5; topicId++) {
    for (let i = 0; i < perTopic; i++) out.push({ id: id++, topicId });
  }
  return out;
}

describe("scoring", () => {
  it("computes accuracy", () => {
    expect(accuracyPct(8, 10)).toBe(80);
    expect(accuracyPct(0, 0)).toBe(0);
  });
  it("maps accuracy to levels at the documented thresholds", () => {
    expect(levelFor(85)).toBe("Excellent understanding");
    expect(levelFor(84)).toBe("Good understanding");
    expect(levelFor(70)).toBe("Good understanding");
    expect(levelFor(69)).toBe("Developing");
    expect(levelFor(50)).toBe("Developing");
    expect(levelFor(49)).toBe("Needs more practice");
  });
});

describe("medals and hints", () => {
  it("awards medals at the thresholds", () => {
    expect(medalFor(10)).toBe("gold");
    expect(medalFor(9)).toBe("gold");
    expect(medalFor(8)).toBe("silver");
    expect(medalFor(7)).toBe("silver");
    expect(medalFor(6)).toBe("bronze");
    expect(medalFor(5)).toBe("bronze");
    expect(medalFor(4)).toBe("none");
    expect(medalFor(0)).toBe("none");
  });
  it("rewards hints per medal", () => {
    expect(HINT_REWARD).toEqual({ gold: 3, silver: 2, bronze: 1, none: 0 });
  });
  it("finds the best medal", () => {
    expect(bestMedal([])).toBeNull();
    expect(bestMedal([null, "bronze", "none"])).toBe("bronze");
    expect(bestMedal(["silver", "gold", "bronze"])).toBe("gold");
  });
});

describe("age and level", () => {
  it("suggests a starting level by age", () => {
    expect(defaultDifficulty(8)).toBe("easy");
    expect(defaultDifficulty(9)).toBe("easy");
    expect(defaultDifficulty(10)).toBe("medium");
  });
  it("derives age from date of birth", () => {
    expect(ageFromDob(new Date("2016-06-15"), new Date("2025-06-14"))).toBe(8);
    expect(ageFromDob(new Date("2016-06-15"), new Date("2025-06-15"))).toBe(9);
  });
});

describe("allocate", () => {
  it("gives every topic at least one question and totals the requested number", () => {
    const res = allocate(
      [1, 2, 3, 4, 5].map((id) => ({ id, weight: 1, available: 4 })),
      10,
    );
    expect([...res.values()].reduce((a, b) => a + b, 0)).toBe(10);
    expect(Math.min(...res.values())).toBeGreaterThanOrEqual(1);
  });
  it("gives more questions to heavier (weaker) topics", () => {
    const res = allocate(
      [
        { id: 1, weight: 2.5, available: 4 },
        { id: 2, weight: 1, available: 4 },
        { id: 3, weight: 1, available: 4 },
        { id: 4, weight: 1, available: 4 },
        { id: 5, weight: 1, available: 4 },
      ],
      10,
    );
    expect(res.get(1)!).toBeGreaterThan(res.get(2)!);
  });
  it("never exceeds availability", () => {
    const res = allocate(
      [
        { id: 1, weight: 5, available: 1 },
        { id: 2, weight: 1, available: 3 },
      ],
      10,
    );
    expect(res.get(1)).toBe(1);
    expect(res.get(2)).toBe(3);
  });
});

describe("pickQuestions", () => {
  it("returns 10 distinct questions", () => {
    const picked = pickQuestions({ candidates: bank(), stats: new Map(), lastSeen: new Map(), rng: seeded() });
    expect(picked).toHaveLength(10);
    expect(new Set(picked.map((p) => p.id)).size).toBe(10);
  });
  it("prefers questions the kid has not seen", () => {
    const candidates = bank();
    const seen = new Map<number, number>([
      [1, 1000],
      [2, 2000],
    ]);
    for (let i = 0; i < 20; i++) {
      const picked = pickQuestions({ candidates, stats: new Map(), lastSeen: seen, rng: seeded(i + 1) });
      const topic1 = picked.filter((p) => p.topicId === 1).map((p) => p.id);
      expect(topic1.every((id) => id === 3 || id === 4)).toBe(true);
    }
  });
  it("falls back to the least recently seen when everything was seen", () => {
    const candidates: Candidate[] = [
      { id: 1, topicId: 1 },
      { id: 2, topicId: 1 },
      { id: 3, topicId: 1 },
    ];
    const seen = new Map([
      [1, 300],
      [2, 100],
      [3, 200],
    ]);
    const picked = pickQuestions({ candidates, stats: new Map(), lastSeen: seen, total: 2, rng: seeded() });
    expect(picked.map((p) => p.id).sort()).toEqual([2, 3]);
  });
  it("asks more about a weak topic", () => {
    const stats = new Map([[3, { attempted: 8, correct: 2 }]]);
    for (const id of [1, 2, 4, 5]) stats.set(id, { attempted: 8, correct: 8 });
    const picked = pickQuestions({ candidates: bank(), stats, lastSeen: new Map(), rng: seeded(7) });
    expect(picked.filter((p) => p.topicId === 3).length).toBeGreaterThan(2);
  });
  it("produces different quizzes on different attempts", () => {
    const big = bank(10);
    const a = pickQuestions({ candidates: big, stats: new Map(), lastSeen: new Map(), rng: seeded(1) });
    const b = pickQuestions({ candidates: big, stats: new Map(), lastSeen: new Map(), rng: seeded(2) });
    expect(a.map((x) => x.id)).not.toEqual(b.map((x) => x.id));
  });
});

describe("shuffleOptions", () => {
  it("keeps the correct answer pointing at the same text", () => {
    const options = ["Venus", "Mars", "Jupiter", "Mercury"];
    for (let seed = 1; seed < 30; seed++) {
      const r = shuffleOptions(options, 1, "single_choice", seeded(seed));
      expect([...r.options].sort()).toEqual([...options].sort());
      expect(r.options[r.correctIndex]).toBe("Mars");
    }
  });
  it("moves the answer around across attempts", () => {
    const positions = new Set<number>();
    for (let seed = 1; seed < 40; seed++) {
      positions.add(shuffleOptions(["a", "b", "c", "d"], 0, "single_choice", seeded(seed * 104729)).correctIndex);
    }
    expect(positions.size).toBeGreaterThan(1);
  });
  it("leaves true/false in order", () => {
    expect(shuffleOptions(["True", "False"], 1, "true_false", seeded())).toEqual({
      options: ["True", "False"],
      correctIndex: 1,
    });
  });
});

describe("buildReport", () => {
  const responses = [
    { topicId: 1, topicName: "Solar System", isCorrect: true },
    { topicId: 1, topicName: "Solar System", isCorrect: true },
    { topicId: 2, topicName: "Physics", isCorrect: false },
    { topicId: 2, topicName: "Physics", isCorrect: true },
    { topicId: 3, topicName: "Plants", isCorrect: false },
    { topicId: 3, topicName: "Plants", isCorrect: false },
  ];
  it("summarises strengths and gaps", () => {
    const r = buildReport(responses, "Science", "medium");
    expect(r.score).toBe(50);
    expect(r.correct).toBe(3);
    expect(r.incorrect).toBe(3);
    expect(r.medal).toBe("none");
    expect(r.strengths).toEqual(["Solar System"]);
    expect(r.toImprove).toEqual(expect.arrayContaining(["Physics", "Plants"]));
  });
  it("suggests an easier level after no medal, and a harder one after gold", () => {
    expect(buildReport(responses, "Science", "medium").nextMission).toContain("Low level");
    const perfect = Array.from({ length: 10 }, () => ({ topicId: 1, topicName: "T", isCorrect: true }));
    expect(buildReport(perfect, "Science", "easy").nextMission).toContain("Medium level");
    expect(buildReport(perfect, "Science", "hard").nextMission).toContain("highest level");
  });
  it("points to the weakest topic when a medal was earned but gaps remain", () => {
    const mixed = [
      ...Array.from({ length: 6 }, () => ({ topicId: 1, topicName: "Strong", isCorrect: true })),
      { topicId: 2, topicName: "Weak", isCorrect: false },
      { topicId: 2, topicName: "Weak", isCorrect: false },
    ];
    const r = buildReport(mixed, "Science", "medium");
    expect(r.medal).toBe("bronze");
    expect(r.nextMission).toContain("Weak");
  });
});

describe("skipped questions", () => {
  it("count as no points but not as wrong answers", () => {
    const rs = [
      ...Array.from({ length: 6 }, () => ({ topicId: 1, topicName: "A", isCorrect: true })),
      { topicId: 2, topicName: "B", isCorrect: false },
      { topicId: 2, topicName: "B", isCorrect: false, answered: false },
      { topicId: 2, topicName: "B", isCorrect: false, answered: false },
      { topicId: 2, topicName: "B", isCorrect: false, answered: false },
    ];
    const r = buildReport(rs, "Science", "easy");
    expect(r.attempted).toBe(10);
    expect(r.correct).toBe(6);
    expect(r.incorrect).toBe(1);
    expect(r.skipped).toBe(3);
    expect(r.score).toBe(60);
    expect(r.medal).toBe("bronze");
  });
});

describe("topicStatus", () => {
  it("withholds judgement on little evidence", () => {
    expect(topicStatus({ attempted: 2, correct: 2 })).toBe("Not enough data");
    expect(topicStatus({ attempted: 8, correct: 8 })).toBe("Strong");
    expect(topicStatus({ attempted: 8, correct: 5 })).toBe("Improving");
    expect(topicStatus({ attempted: 8, correct: 2 })).toBe("Needs practice");
  });
});
