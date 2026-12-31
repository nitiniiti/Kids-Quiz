/** Artwork for the app icons: a white star on the app's indigo-to-pink gradient. */
export function IconArt({ size, maskable = false }: { size: number; maskable?: boolean }) {
  // Maskable icons get cropped by the phone, so the star stays inside the centre 60%.
  const star = Math.round(size * (maskable ? 0.5 : 0.62));
  const radius = maskable ? 0 : Math.round(size * 0.22);
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #4f46e5 0%, #ec4899 100%)",
        borderRadius: radius,
      }}
    >
      <svg width={star} height={star} viewBox="0 0 100 100">
        <polygon
          points="50,6 62,37 95,39 69,59 78,92 50,73 22,92 31,59 5,39 38,37"
          fill="#ffffff"
          stroke="#fde68a"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
