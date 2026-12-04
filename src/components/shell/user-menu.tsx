import { getCurrentProfile, displayName, initials } from "@/lib/auth";
import { ThemeSync } from "@/components/theme/theme-sync";
import { UserMenuButton } from "./user-menu-button";
import { AdminSidebarLinks } from "./nav-link";

export async function UserMenu() {
  const profile = await getCurrentProfile();
  if (!profile) return null;
  return (
    <>
      <ThemeSync profileTheme={profile.theme} />
      <UserMenuButton
        name={displayName(profile)}
        email={profile.email}
        initials={initials(profile)}
        role={profile.role}
        superAdmin={profile.is_super_admin}
      />
    </>
  );
}

export async function AdminNav() {
  const profile = await getCurrentProfile();
  if (profile?.role !== "admin" || !profile.active) return null;
  return <AdminSidebarLinks superAdmin={profile.is_super_admin} />;
}

export function UserMenuSkeleton() {
  return <div className="size-10 animate-pulse rounded-full bg-surface-2" />;
}
