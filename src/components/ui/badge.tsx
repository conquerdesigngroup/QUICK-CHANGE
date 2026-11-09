import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

type Tone = "neutral" | "primary" | "accent" | "warning" | "danger";

const tones: Record<Tone, string> = {
  neutral: "bg-surface-3 text-muted",
  primary: "bg-primary-soft text-primary",
  accent: "bg-accent-soft text-accent",
  warning: "bg-warning/15 text-warning",
  danger: "bg-danger-soft text-danger",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", tones[tone], className)}>
      {children}
    </span>
  );
}
