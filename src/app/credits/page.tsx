import type { Metadata } from "next";
import { listPhotoCredits } from "@/lib/quiz-service";

export const metadata: Metadata = { title: "Photo credits · WonderLearn" };
export const dynamic = "force-dynamic";

export default async function CreditsPage() {
  const photos = await listPhotoCredits();
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-3xl font-black">Photo credits</h1>
      <p className="mt-1 text-indigo-900/70">
        Thank you to the photographers who share their work for everyone to use. Each photo links to its original page on
        Wikimedia Commons, where you can see the full licence.
      </p>
      <ul className="card mt-4 divide-y divide-indigo-50 p-2 sm:p-4">
        {photos.map((p) => (
          <li key={p.path} className="py-3 text-sm">
            <p className="font-bold">{p.title}</p>
            <p className="text-indigo-900/70">
              {p.author} ·{" "}
              {p.licenseUrl ? (
                <a href={p.licenseUrl} target="_blank" rel="noopener noreferrer" className="underline">{p.license}</a>
              ) : (
                p.license
              )}{" "}
              ·{" "}
              <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">
                Wikimedia Commons
              </a>
            </p>
          </li>
        ))}
        {photos.length === 0 && <li className="py-3 text-sm text-indigo-900/70">No photos yet.</li>}
      </ul>
    </div>
  );
}
