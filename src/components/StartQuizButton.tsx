"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Difficulty } from "@/lib/engine";

export default function StartQuizButton({
  subject,
  difficulty,
  label = "Start quiz ▶",
  ghost = false,
}: {
  subject: string;
  difficulty: Difficulty;
  label?: string;
  ghost?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/quizzes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, difficulty }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      router.push(`/quiz/${data.id}`);
      return;
    }
    if (res.status === 401) {
      router.push("/");
      return;
    }
    setError(data.error ?? "Could not start the quiz.");
    setBusy(false);
  }

  return (
    <div>
      <button className={ghost ? "btn btn-ghost" : "btn"} onClick={start} disabled={busy}>
        {busy ? "Getting ready..." : label}
      </button>
      {error && <p role="alert" className="mt-2 font-semibold text-rose-700">{error}</p>}
    </div>
  );
}
