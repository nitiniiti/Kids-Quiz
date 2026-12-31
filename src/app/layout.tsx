import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { getCurrentKid } from "@/lib/auth";
import NavLinks from "@/components/NavLinks";
import PwaSetup from "@/components/PwaSetup";

export const metadata: Metadata = {
  title: "Kids Quiz",
  description: "Fun quizzes for curious kids aged 3 to 12.",
  applicationName: "Kids Quiz",
  appleWebApp: { capable: true, title: "Kids Quiz", statusBarStyle: "default" },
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
        <header className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1.5 sm:px-4 sm:py-4">
          <Link href={kid ? "/subjects" : "/"} className="tap whitespace-nowrap text-lg font-black text-indigo-700 sm:text-2xl">
            🌟 Kids Quiz
          </Link>
          {kid && <NavLinks hints={kid.hints} name={kid.name} avatar={kid.avatar} username={kid.username} />}
        </header>
        <main className="mx-auto max-w-4xl px-3 pb-4 sm:px-4 sm:pb-16">{children}</main>
        <footer className="mx-auto max-w-4xl px-4 pb-4 text-center text-[11px] sm:pb-6 sm:text-xs text-indigo-900/50">
          <Link href="/credits" className="tap inline-block px-2 underline">Photo credits</Link>
        </footer>
        <PwaSetup />
      </body>
    </html>
  );
}
