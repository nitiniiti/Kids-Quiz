"use client";

import { useRouter } from "next/navigation";

export default function SignOutButton() {
  const router = useRouter();
  return (
    <button
      className="whitespace-nowrap rounded-full px-2 py-1 hover:bg-white sm:px-3"
      onClick={async () => {
        await fetch("/api/session", { method: "DELETE" });
        router.push("/");
        router.refresh();
      }}
    >
      Switch kid
    </button>
  );
}
