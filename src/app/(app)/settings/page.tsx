import type { Metadata } from "next";
import { PageFrame } from "@/components/page-frame";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth";
import { ThemeSelector } from "@/components/theme/theme-toggle";
import { Card } from "@/components/ui/card";
import { PageHeader, Skeleton } from "@/components/ui/page";
import { NameForm, PasswordForm } from "./forms";

export const metadata: Metadata = { title: "Settings" };

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="font-semibold">{title}</h2>
      {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      <div className="mt-5">{children}</div>
    </Card>
  );
}

export default function SettingsPage() {
  return (
    <PageFrame>
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Account & Settings" />
        <div className="space-y-5">
          <Section title="Appearance" description="Saved to your account. System follows your device.">
            <ThemeSelector />
          </Section>
          <Suspense fallback={<Skeleton className="h-64" />}>
            <AccountSections />
          </Suspense>
        </div>
      </div>
    </PageFrame>
  );
}

async function AccountSections() {
  const me = await requireUser();
  return (
    <>
      <Section title="Profile">
        <NameForm fullName={me.full_name} email={me.email} />
      </Section>
      <Section title="Password">
        <PasswordForm />
      </Section>
    </>
  );
}
