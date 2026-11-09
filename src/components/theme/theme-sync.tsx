"use client";

import { useEffect } from "react";
import { useTheme } from "./theme-provider";
import type { ThemePref } from "@/lib/types";

/** Adopts the theme saved on the user's profile (so it follows them across devices). */
export function ThemeSync({ profileTheme }: { profileTheme: ThemePref }) {
  const { setPref } = useTheme();
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem("qc-theme");
    } catch {}
    if (stored !== profileTheme) setPref(profileTheme);
  }, [profileTheme, setPref]);
  return null;
}
