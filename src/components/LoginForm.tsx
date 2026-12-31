"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, pin: pin || undefined }),
    });
    if (res.ok) {
      router.push("/subjects");
      router.refresh();
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "Something went wrong. Please try again.");
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="font-bold" htmlFor="login-username">Username</label>
      <input id="login-username" className="input" value={username} onChange={(e) => setUsername(e.target.value)}
        autoCapitalize="none" autoComplete="username" required />
      <label className="font-bold" htmlFor="login-pin">PIN <span className="font-normal text-indigo-900/60">(if you have one)</span></label>
      <input id="login-pin" className="input" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
        inputMode="numeric" type="password" autoComplete="off" />
      {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 font-semibold text-rose-700">{error}</p>}
      <button className="btn" disabled={busy || !username}>{busy ? "Signing in..." : "Let's go! 🚀"}</button>
    </form>
  );
}
