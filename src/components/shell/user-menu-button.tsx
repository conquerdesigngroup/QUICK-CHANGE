"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LogOut, Settings } from "lucide-react";
import { signOut } from "@/lib/auth-actions";
import type { AppRole } from "@/lib/types";

export function UserMenuButton({
  name,
  email,
  initials,
  role,
  superAdmin,
}: {
  name: string;
  email: string;
  initials: string;
  role: AppRole;
  superAdmin?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex size-10 items-center justify-center rounded-full bg-[linear-gradient(135deg,var(--primary),var(--accent))] p-[2px] transition-transform active:scale-95"
      >
        <span className="flex size-full items-center justify-center rounded-full bg-surface text-sm font-semibold">
          {initials}
        </span>
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-border bg-surface shadow-card"
        >
          <div className="border-b border-border px-4 py-3">
            <p className="truncate font-medium">{name}</p>
            <p className="truncate text-xs text-muted">{email}</p>
            <p className="mt-1.5 text-[11px] font-semibold tracking-wide text-primary uppercase">
              {superAdmin ? "Super admin" : role === "admin" ? "Admin" : "Team member"}
            </p>
          </div>
          <div className="p-1.5">
            <Link
              href="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex h-11 items-center gap-3 rounded-xl px-3 text-sm hover:bg-surface-2"
            >
              <Settings className="size-4 text-muted" /> Account & Settings
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                role="menuitem"
                className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-danger hover:bg-danger-soft"
              >
                <LogOut className="size-4" /> Sign out
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
