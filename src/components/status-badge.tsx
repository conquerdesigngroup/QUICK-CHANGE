import type { CostumeStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STATUS: Record<CostumeStatus, { label: string; className: string }> = {
  available: { label: "Available", className: "bg-accent-soft text-accent" },
  partially_checked_out: { label: "Partially out", className: "bg-warning/15 text-warning" },
  checked_out: { label: "Checked out", className: "bg-primary-soft text-primary" },
};

export const STATUS_LABEL: Record<CostumeStatus, string> = {
  available: "Available",
  partially_checked_out: "Partially checked out",
  checked_out: "Checked out",
};

export function StatusBadge({ status, solid, className }: { status: CostumeStatus; solid?: boolean; className?: string }) {
  const s = STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        s.className,
        solid && "bg-bg/80 backdrop-blur-md",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {s.label}
    </span>
  );
}
