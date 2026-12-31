import type { PhotoCredit } from "@/lib/quiz-service";

/** Photo credit line: author and licence, linked to the page where the photo came from. */
export function PhotoCreditLink({ photo, className }: { photo: PhotoCredit; className?: string }) {
  return (
    <a href={photo.sourceUrl} target="_blank" rel="noopener noreferrer" className={className}
      title={`${photo.title} (${photo.license}) on Wikimedia Commons`}>
      📷 {photo.author} · {photo.license}
    </a>
  );
}
