"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActivePath, type NavItem } from "./nav";
import { useShell } from "./shell-context";

export function SidebarLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  const { collapsed } = useShell();
  const active = isActivePath(pathname, item.href);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      title={collapsed ? item.label : undefined}
      className={cn(
        "group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
        active ? "bg-primary-soft text-text" : "text-muted hover:bg-surface-2 hover:text-text",
        collapsed && "justify-center px-0",
      )}
    >
      {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-primary" aria-hidden />}
      <Icon className={cn("size-5 shrink-0", active ? "text-primary" : "text-subtle group-hover:text-text")} />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );
}

/** Admin-only sidebar entries. Rendered by the server only for admins. */
export function AdminSidebarLinks() {
  return (
    <>
      {NAV_ITEMS.filter((i) => i.adminOnly).map((item) => (
        <SidebarLink key={item.href} item={item} />
      ))}
    </>
  );
}
