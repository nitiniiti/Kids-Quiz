/**
 * Colourful picture tile for a subject.
 *
 * If a picture exists at public/images/subjects/<slug>.(webp|png|jpg), the subjects page passes its URL
 * and it is shown instead (for example an illustration made with an image generator).
 * Otherwise a tile is drawn from emoji on a gradient, so every subject has art with no extra files.
 */
type Piece = { e: string; cls: string };

const SCENES: Record<string, { bg: string; main: string; pieces: Piece[] }> = {
  computer: { bg: "from-violet-400 to-indigo-600", main: "💻", pieces: [{ e: "🤖", cls: "right-1 top-1 text-2xl" }, { e: "🖱️", cls: "bottom-1 right-1 text-xl" }, { e: "⌨️", cls: "bottom-1 left-1 text-xl" }] },
  maths: { bg: "from-amber-300 to-orange-500", main: "🔢", pieces: [{ e: "➕", cls: "left-1 top-1 text-xl" }, { e: "📐", cls: "bottom-1 left-1 text-2xl" }, { e: "✖️", cls: "bottom-1 right-1 text-xl" }] },
  science: { bg: "from-emerald-300 to-teal-600", main: "🔬", pieces: [{ e: "🧪", cls: "left-1 top-1 text-2xl" }, { e: "🪐", cls: "right-1 top-1 text-2xl" }, { e: "🌱", cls: "bottom-1 right-1 text-xl" }] },
  geography: { bg: "from-sky-300 to-blue-600", main: "🌍", pieces: [{ e: "🗺️", cls: "right-1 top-1 text-2xl" }, { e: "🧭", cls: "bottom-1 left-1 text-2xl" }, { e: "⛰️", cls: "bottom-1 right-1 text-xl" }] },
  history: { bg: "from-amber-200 to-yellow-600", main: "🏛️", pieces: [{ e: "📜", cls: "bottom-1 left-1 text-2xl" }, { e: "🏺", cls: "bottom-1 right-1 text-2xl" }, { e: "🗿", cls: "right-1 top-1 text-xl" }] },
  english: { bg: "from-green-300 to-lime-600", main: "📚", pieces: [{ e: "✏️", cls: "right-1 top-1 text-2xl" }, { e: "🔤", cls: "left-1 top-1 text-xl" }, { e: "🖋️", cls: "bottom-1 right-1 text-xl" }] },
  "logical-reasoning": { bg: "from-fuchsia-300 to-purple-600", main: "🧩", pieces: [{ e: "❓", cls: "right-1 top-1 text-2xl" }, { e: "💡", cls: "left-1 top-1 text-2xl" }, { e: "🔢", cls: "bottom-1 left-1 text-xl" }] },
  "animals-nature": { bg: "from-lime-300 to-green-600", main: "🦊", pieces: [{ e: "🦜", cls: "right-1 top-1 text-2xl" }, { e: "🌴", cls: "left-1 top-1 text-2xl" }, { e: "🦋", cls: "bottom-1 left-1 text-xl" }, { e: "🌿", cls: "bottom-1 right-1 text-xl" }] },
  "art-creativity": { bg: "from-pink-300 to-rose-500", main: "🎨", pieces: [{ e: "✨", cls: "left-1 top-1 text-xl" }, { e: "🎵", cls: "right-1 top-1 text-2xl" }, { e: "🖌️", cls: "bottom-1 right-1 text-2xl" }] },
  movies: { bg: "from-rose-400 to-red-600", main: "🎬", pieces: [{ e: "⭐", cls: "left-1 top-1 text-xl" }, { e: "🎞️", cls: "bottom-1 left-1 text-xl" }, { e: "🍿", cls: "bottom-1 right-1 text-2xl" }] },
  sports: { bg: "from-lime-300 to-emerald-600", main: "⚽", pieces: [{ e: "🏀", cls: "left-1 top-1 text-xl" }, { e: "🏅", cls: "right-1 top-1 text-2xl" }, { e: "🏏", cls: "bottom-1 left-1 text-2xl" }] },
  superheroes: { bg: "from-red-400 to-blue-700", main: "🦸", pieces: [{ e: "💥", cls: "left-1 top-1 text-xl" }, { e: "⚡", cls: "right-1 top-1 text-2xl" }, { e: "🛡️", cls: "bottom-1 left-1 text-2xl" }] },
};

export default function SubjectArt({ slug, emoji, imageUrl }: { slug: string; emoji: string; imageUrl?: string | null }) {
  if (imageUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={imageUrl} alt="" className="h-20 w-20 shrink-0 rounded-2xl object-cover shadow-md ring-2 ring-white" />;
  }
  const scene = SCENES[slug] ?? { bg: "from-indigo-300 to-indigo-600", main: emoji, pieces: [] };
  return (
    <div aria-hidden className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br shadow-md ring-2 ring-white ${scene.bg}`}>
      <div className="absolute left-1/2 top-1/2 h-12 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/30" />
      <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-4xl drop-shadow">{scene.main}</span>
      {scene.pieces.map((p) => (
        <span key={p.e} className={`absolute leading-none drop-shadow ${p.cls}`}>{p.e}</span>
      ))}
    </div>
  );
}
