import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { getCurrentKid } from "@/lib/auth";
import SignOutButton from "@/components/SignOutButton";
import PwaSetup from "@/components/PwaSetup";

export const metadata: Metadata = {
  title: "WonderLearn",
  description: "Fun quizzes for curious kids aged 3 to 12.",
  applicationName: "WonderLearn",
  appleWebApp: { capable: true, title: "WonderLearn", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#4f46e5",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const kid = await getCurrentKid();
  return (
    <html lang="en">
      <body>
        <header className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3 sm:py-4">
          <Link href={kid ? "/subjects" : "/"} className="whitespace-nowrap text-xl font-black text-indigo-700 sm:text-2xl">
            🌟 WonderLearn
          </Link>
          {kid && (
            <nav className="flex w-full items-center justify-between gap-1 text-sm font-bold sm:w-auto sm:justify-end sm:gap-3 sm:text-base">
              <Link href="/subjects" className="whitespace-nowrap rounded-full px-2 py-1 hover:bg-white sm:px-3">Quizzes</Link>
              <Link href="/progress" className="whitespace-nowrap rounded-full px-2 py-1 hover:bg-white sm:px-3">My Progress</Link>
              <span className="whitespace-nowrap rounded-full bg-amber-100 px-2 py-1 sm:px-3" title="Hints you can use in quizzes">
                💡 {kid.hints}<span className="hidden sm:inline"> {kid.hints === 1 ? "hint" : "hints"}</span>
              </span>
              <span className="hidden whitespace-nowrap rounded-full bg-white px-3 py-1 md:inline" title={`@${kid.username}`}>
                {kid.avatar} {kid.name}
              </span>
              <SignOutButton />
            </nav>
          )}
        </header>
        <main className="mx-auto max-w-4xl px-4 pb-16">{children}</main>
        <footer className="mx-auto max-w-4xl px-4 pb-6 text-center text-xs text-indigo-900/50">
          <Link href="/credits" className="underline">Photo credits</Link>
        </footer>
        <PwaSetup />
      </body>
    </html>
  );
}
