/** The four groups shown as tabs above the subject cards. */
export type CategoryId = "learn" | "think" | "explore" | "fun";

export const CATEGORIES: { id: CategoryId; name: string; emoji: string; tagline: string }[] = [
  { id: "learn", name: "Learn", emoji: "📚", tagline: "School subjects, made fun" },
  { id: "think", name: "Think", emoji: "🧠", tagline: "Puzzles and brain teasers" },
  { id: "explore", name: "Explore", emoji: "🧭", tagline: "Discover animals, nature and art" },
  { id: "fun", name: "Have Fun", emoji: "🎉", tagline: "Movies, sports and heroes" },
];

export function isCategoryId(v: unknown): v is CategoryId {
  return CATEGORIES.some((c) => c.id === v);
}
