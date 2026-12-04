"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { NAV_ITEMS, isActivePath, type NavItem } from "./nav";
import { useShell } from "./shell-context";

/** usePathname reads the URL, so it sits behind Suspense; the fallback is the same link, not highlighted. */
export function SidebarLink({ item }: { item: NavItem }) {
  return (
    <Suspense fallback={<SidebarLinkView item={item} active={false} />}>
      <ActiveSidebarLink item={item} />
    </Suspense>
  );
}

function ActiveSidebarLink({ item }: { item: NavItem }) {
  const pathname = usePathname();
  return <SidebarLinkView item={item} active={isActivePath(pathname, item.href)} />;
}

function SidebarLinkView({ item, active }: { item: NavItem; active: boolean }) {
  const { collapsed } = useShell();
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
export function AdminSidebarLinks({ superAdmin }: { superAdmin: boolean }) {
  return (
    <>
      {NAV_ITEMS.filter((i) => i.adminOnly && (superAdmin || !i.superAdminOnly)).map((item) => (
        <SidebarLink key={item.href} item={item} />
      ))}
    </>
  );
}
