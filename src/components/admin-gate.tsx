import { requireAdmin, requireUser } from "@/lib/auth";
import type { ReactNode } from "react";

/** Renders children only for active admins (redirects others). Place inside <Suspense>. */
export async function AdminGate({ children }: { children: ReactNode }) {
  await requireAdmin();
  return <>{children}</>;
}

/** Renders children only for active signed-in users. Place inside <Suspense>. */
export async function UserGate({ children }: { children: ReactNode }) {
  await requireUser();
  return <>{children}</>;
}
