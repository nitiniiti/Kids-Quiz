"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import SignOutButton from "./SignOutButton";

// A link counts as "current" for its own page and for the pages reached from it.
const LINKS = [
  { href: "/subjects", label: "Quizzes", sections: ["/subjects", "/quiz", "/results"] },
  { href: "/progress", label: "My Progress", sections: ["/progress"] },
];

export default function NavLinks({ hints, name, avatar, username }: { hints: number; name: string; avatar: string; username: string }) {
  const pathname = usePathname() ?? "";

  return (
    <nav aria-label="Main" className="flex w-full items-center justify-between gap-1 text-base font-bold sm:w-auto sm:justify-end sm:gap-3">
      {LINKS.map((l) => {
        const current = l.sections.some((s) => pathname === s || pathname.startsWith(s + "/"));
        return (
          <Link key={l.href} href={l.href} aria-current={current ? "page" : undefined}
            className={`tap whitespace-nowrap rounded-full px-2.5 py-2 transition sm:px-3 sm:py-1 ${
              current ? "bg-indigo-600 text-white shadow-md" : "hover:bg-white"
            }`}>
            {l.label}
          </Link>
        );
      })}
      <span className="whitespace-nowrap rounded-full bg-amber-100 px-2.5 py-1.5 sm:px-3 sm:py-1" title="Hints you can use in quizzes">
        💡 {hints}<span className="hidden sm:inline"> {hints === 1 ? "hint" : "hints"}</span>
      </span>
      <span className="hidden whitespace-nowrap rounded-full bg-white px-3 py-1 md:inline" title={`@${username}`}>
        {avatar} {name}
      </span>
      <SignOutButton />
    </nav>
  );
}
