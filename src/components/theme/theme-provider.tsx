"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { ThemePref } from "@/lib/types";

type ThemeContextValue = {
  pref: ThemePref;
  resolved: "dark" | "light";
  setPref: (pref: ThemePref) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "qc-theme";

function systemTheme(): "dark" | "light" {
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function readPref(): ThemePref {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (v === "dark" || v === "light" || v === "system") return v;
  } catch {}
  return "system";
}

function apply(pref: ThemePref) {
  const resolved = pref === "system" ? systemTheme() : pref;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.dataset.themePref = pref;
  return resolved;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Initial values match what the inline script already put on <html>.
  const [pref, setPrefState] = useState<ThemePref>("system");
  const [resolved, setResolved] = useState<"dark" | "light">("dark");

  useEffect(() => {
    const p = readPref();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sync from localStorage after hydration
    setPrefState(p);
    setResolved(apply(p));
  }, []);

  useEffect(() => {
    if (pref !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = () => setResolved(apply("system"));
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [pref]);

  const setPref = useCallback((next: ThemePref) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    setPrefState(next);
    setResolved(apply(next));
  }, []);

  return <ThemeContext value={{ pref, resolved, setPref }}>{children}</ThemeContext>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}
