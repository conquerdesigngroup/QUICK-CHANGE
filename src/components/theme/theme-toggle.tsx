"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTransition } from "react";
import { useTheme } from "./theme-provider";
import { saveThemePreference } from "./theme-actions";
import type { ThemePref } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Header button: flips between dark and light. */
export function ThemeToggleButton({ className }: { className?: string }) {
  const { resolved, setPref } = useTheme();
  const [, startTransition] = useTransition();
  const next: ThemePref = resolved === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => {
        setPref(next);
        startTransition(() => saveThemePreference(next));
      }}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-ring",
        className,
      )}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
    >
      {resolved === "dark" ? <Sun className="size-5" /> : <Moon className="size-5" />}
    </button>
  );
}

const OPTIONS: { value: ThemePref; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "light", label: "Light", icon: Sun },
];

/** Settings page: three-way segmented control. */
export function ThemeSelector() {
  const { pref, setPref } = useTheme();
  const [, startTransition] = useTransition();
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2 rounded-2xl bg-surface-2 p-1.5">
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = pref === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              setPref(value);
              startTransition(() => saveThemePreference(value));
            }}
            className={cn(
              "flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium transition-all",
              active ? "bg-surface text-text shadow-card ring-1 ring-primary/40" : "text-muted hover:text-text",
            )}
          >
            <Icon className={cn("size-4", active && "text-primary")} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
