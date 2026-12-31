"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

const DISMISSED_KEY = "wl_install_dismissed";

/** Registers the service worker and offers "install the app" when the phone allows it. */
export default function PwaSetup() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [showIosHint, setShowIosHint] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* The app works without it. */
      });
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone || localStorage.getItem(DISMISSED_KEY)) return;

    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep it for our own button
      setPrompt(e as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", () => setPrompt(null));

    // iPhone and iPad Safari can't show an install prompt. Tell the child how to do it by hand.
    const ua = navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
    const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    if (isIos && isSafari) setShowIosHint(true);

    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISSED_KEY, "1");
    setPrompt(null);
    setShowIosHint(false);
  }

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    await prompt.userChoice;
    setPrompt(null);
  }

  // Never cover the answers while a child is taking a quiz.
  if (pathname?.startsWith("/quiz/")) return null;
  if (!prompt && !showIosHint) return null;

  return (
    <div role="region" aria-label="Install Kids Quiz"
      className="fixed inset-x-2 bottom-2 z-50 mx-auto flex max-w-md items-center gap-2 rounded-2xl bg-white p-2 shadow-xl ring-2 ring-indigo-200 sm:inset-x-3 sm:bottom-3 sm:gap-3 sm:p-3">
      <span className="text-2xl sm:text-3xl" aria-hidden>🌟</span>
      <p className="flex-1 text-sm font-bold">
        {prompt ? "Add Kids Quiz to your home screen!" : "Add Kids Quiz to your home screen: tap Share, then “Add to Home Screen”."}
      </p>
      {prompt && <button className="btn px-4 py-2 text-sm" onClick={install}>Install</button>}
      <button className="tap px-3 py-2 text-2xl leading-none text-indigo-900/50" onClick={dismiss} aria-label="Not now">×</button>
    </div>
  );
}
