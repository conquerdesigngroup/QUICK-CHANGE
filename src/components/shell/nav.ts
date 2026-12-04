import { ArrowLeftRight, History, ListChecks, Settings, Shirt, UserCog, Users, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean; superAdminOnly?: boolean };

export const NAV_ITEMS: NavItem[] = [
  { href: "/inventory", label: "Inventory", icon: Shirt },
  { href: "/checkout", label: "Check-Out", icon: ArrowLeftRight },
  { href: "/dancers", label: "Dancers & Classes", icon: Users },
  { href: "/lists", label: "Manage Lists", icon: ListChecks },
  { href: "/activity", label: "Audit Log", icon: History, adminOnly: true, superAdminOnly: true },
  { href: "/users", label: "Users", icon: UserCog, adminOnly: true },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function isActivePath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
