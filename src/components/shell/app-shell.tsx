"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { ArrowLeftRight, MoreHorizontal, PanelLeftClose, PanelLeftOpen, Plus, Shirt, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggleButton } from "@/components/theme/theme-toggle";
import { Logo, LogoMark } from "./logo";
import { NAV_ITEMS, isActivePath } from "./nav";
import { SidebarLink } from "./nav-link";
import { ShellContext } from "./shell-context";

const COLLAPSE_KEY = "qc-sidebar-collapsed";

export function AppShell({
  children,
  adminNav,
  userMenu,
}: {
  children: ReactNode;
  /** Server-rendered admin links (empty for team members). */
  adminNav: ReactNode;
  /** Server-rendered avatar + account menu. */
  userMenu: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restore persisted UI state after hydration
      setCollapsed(localStorage.getItem(COLLAPSE_KEY) === "1");
    } catch {}
  }, []);

  const toggle = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? "0" : "1");
      } catch {}
      return !c;
    });
  };

  const before = NAV_ITEMS.filter((i) => !i.adminOnly && i.href !== "/settings");
  const settings = NAV_ITEMS.find((i) => i.href === "/settings")!;

  return (
    <ShellContext value={{ collapsed }}>
      <div className="flex min-h-dvh">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-surface/80 backdrop-blur transition-[width] duration-200 lg:flex",
            collapsed ? "w-[76px]" : "w-64",
          )}
        >
          <div className={cn("flex h-16 items-center", collapsed ? "justify-center" : "px-5")}>
            <Link href="/inventory" aria-label="Quick Change home">
              <Logo collapsed={collapsed} />
            </Link>
          </div>
          <nav aria-label="Main" className={cn("flex flex-1 flex-col gap-1 overflow-y-auto py-2", collapsed ? "px-3" : "px-3")}>
            {before.map((item) => (
              <SidebarLink key={item.href} item={item} />
            ))}
            {adminNav}
            <SidebarLink item={settings} />
          </nav>
          <div className={cn("border-t border-border p-3", collapsed && "flex justify-center")}>
            <button
              type="button"
              onClick={toggle}
              className={cn(
                "flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-text",
                collapsed ? "w-10 justify-center px-0" : "w-full",
              )}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen className="size-5" /> : <PanelLeftClose className="size-5" />}
              {!collapsed && <span>Collapse</span>}
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Header */}
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-bg/80 px-4 backdrop-blur-xl sm:px-6">
            <Link href="/inventory" className="flex items-center gap-2.5 lg:hidden" aria-label="Quick Change home">
              <LogoMark className="size-8" />
              <span className="font-semibold tracking-tight">Quick Change</span>
            </Link>
            <div className="flex-1" />
            <ThemeToggleButton />
            {userMenu}
          </header>

          <main className="flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pb-12">
            <div className="mx-auto w-full max-w-7xl">{children}</div>
          </main>
        </div>

        <Suspense fallback={<BottomTabBarView pathname="" />}>
          <BottomTabBar />
        </Suspense>
      </div>
    </ShellContext>
  );
}

const TABS = [
  { href: "/inventory", label: "Inventory", icon: Shirt },
  { href: "/checkout", label: "Check-Out", icon: ArrowLeftRight },
  { href: "/dancers", label: "Dancers", icon: Users },
  { href: "/more", label: "More", icon: MoreHorizontal },
];

function BottomTabBar() {
  return <BottomTabBarView pathname={usePathname()} />;
}

function BottomTabBarView({ pathname }: { pathname: string }) {
  const moreActive = ["/more", "/lists", "/activity", "/users", "/settings"].some((p) => isActivePath(pathname, p));

  const tab = (t: (typeof TABS)[number]) => {
    const active = t.href === "/more" ? moreActive : isActivePath(pathname, t.href) && !isActivePath(pathname, "/inventory/new");
    const Icon = t.icon;
    return (
      <Link
        key={t.href}
        href={t.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
          active ? "text-primary" : "text-subtle hover:text-text",
        )}
      >
        <Icon className="size-[22px]" strokeWidth={active ? 2.25 : 1.75} />
        {t.label}
      </Link>
    );
  };

  return (
    <nav
      aria-label="Tabs"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/90 backdrop-blur-xl lg:hidden"
    >
      <div className="mx-auto flex max-w-xl items-end px-2">
        {tab(TABS[0])}
        {tab(TABS[1])}
        <div className="flex flex-1 justify-center">
          <Link
            href="/inventory/new"
            aria-label="Add costume"
            className="-mt-6 mb-1 flex size-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--primary),var(--accent))] text-white shadow-glow ring-4 ring-bg transition-transform active:scale-95"
          >
            <Plus className="size-7" strokeWidth={2.25} />
          </Link>
        </div>
        {tab(TABS[2])}
        {tab(TABS[3])}
      </div>
    </nav>
  );
}
