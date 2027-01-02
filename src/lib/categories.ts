/** The four groups shown as tabs above the subject cards. */
export type CategoryId = "learn" | "think" | "explore" | "fun" | "habits";

export const CATEGORIES: { id: CategoryId; name: string; emoji: string; tagline: string }[] = [
  { id: "learn", name: "Learn", emoji: "📚", tagline: "School subjects and life skills, made fun" },
  { id: "think", name: "Think", emoji: "🧠", tagline: "Puzzles, facts and brain teasers" },
  { id: "explore", name: "Explore", emoji: "🧭", tagline: "Discover animals, space, art and inventions" },
  { id: "fun", name: "Have Fun", emoji: "🎉", tagline: "Movies, music, sports and heroes" },
  { id: "habits", name: "Good Habits", emoji: "🌟", tagline: "Healthy, kind and safe habits for everyday life" },
];

export function isCategoryId(v: unknown): v is CategoryId {
  return CATEGORIES.some((c) => c.id === v);
}
