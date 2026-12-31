"use client";

import { useRouter } from "next/navigation";

export default function SignOutButton() {
  const router = useRouter();
  return (
    <button
      className="tap whitespace-nowrap rounded-full px-2.5 py-2 hover:bg-white sm:px-3 sm:py-1"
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
