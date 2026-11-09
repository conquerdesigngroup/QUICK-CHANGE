import { Suspense } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { AdminNav, UserMenu, UserMenuSkeleton } from "@/components/shell/user-menu";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell
      adminNav={
        <Suspense fallback={null}>
          <AdminNav />
        </Suspense>
      }
      userMenu={
        <Suspense fallback={<UserMenuSkeleton />}>
          <UserMenu />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
