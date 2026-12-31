"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AVATARS, MAX_AGE, MIN_AGE } from "@/lib/validation";

type Errors = Record<string, string>;

export default function ProfileForm() {
  const router = useRouter();
  const [avatar, setAvatar] = useState(AVATARS[0]);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [username, setUsername] = useState("");
  const [dob, setDob] = useState("");
  const [pin, setPin] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    const res = await fetch("/api/profiles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        username,
        avatar,
        age: dob ? undefined : age,
        dateOfBirth: dob || undefined,
        pin: pin || undefined,
      }),
    });
    if (res.ok) {
      router.push("/subjects");
      router.refresh();
      return;
    }
    const data = await res.json().catch(() => ({}));
    setErrors(data.fieldErrors ?? { form: data.error ?? "Something went wrong. Please try again." });
    setBusy(false);
  }

  const Err = ({ k }: { k: string }) =>
    errors[k] ? <p role="alert" className="mt-1 text-sm font-semibold text-rose-700">{errors[k]}</p> : null;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <fieldset>
        <legend className="mb-2 font-bold">Choose your avatar</legend>
        <div className="flex flex-wrap gap-2">
          {AVATARS.map((a) => (
            <button type="button" key={a} onClick={() => setAvatar(a)} aria-pressed={avatar === a}
              className={`h-14 w-14 rounded-2xl border-2 text-3xl ${avatar === a ? "border-indigo-600 bg-indigo-50" : "border-indigo-100 bg-white"}`}>
              {a}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="font-bold" htmlFor="name">Your name</label>
        <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
        <Err k="name" />
      </div>

      <div>
        <label className="font-bold" htmlFor="username">Pick a username</label>
        <input id="username" className="input" value={username} autoCapitalize="none"
          onChange={(e) => setUsername(e.target.value.toLowerCase())} placeholder="aarav9" required />
        <p className="text-sm text-indigo-900/60">Letters, numbers and _ only. Don't use your full name.</p>
        <Err k="username" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="font-bold" htmlFor="age">Age</label>
          <input id="age" className="input" type="number" min={MIN_AGE} max={MAX_AGE} value={age}
            onChange={(e) => setAge(e.target.value)} disabled={!!dob} required={!dob} />
          <Err k="age" />
        </div>
        <div>
          <label className="font-bold" htmlFor="dob">Birthday <span className="font-normal text-indigo-900/60">(optional)</span></label>
          <input id="dob" className="input" type="date" value={dob} max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setDob(e.target.value)} />
          <Err k="dateOfBirth" />
        </div>
      </div>
      {dob && <p className="-mt-2 text-sm text-indigo-900/60">We will work out your age from your birthday.</p>}

      <div>
        <label className="font-bold" htmlFor="pin">Secret PIN <span className="font-normal text-indigo-900/60">(optional, 4 digits)</span></label>
        <input id="pin" className="input" type="password" inputMode="numeric" value={pin} autoComplete="off"
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} />
        <Err k="pin" />
      </div>

      <Err k="form" />
      <button className="btn" disabled={busy}>{busy ? "Creating..." : "Start learning! 🚀"}</button>
    </form>
  );
}
