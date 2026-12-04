import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronDown, History } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Select, inputClasses } from "@/components/ui/field";
import { EmptyState, ListSkeleton, PageHeader } from "@/components/ui/page";
import { formatDate } from "@/lib/format";
import { UUID_RE } from "@/lib/costumes";
import type { ActivityAction } from "@/lib/types";
import type { Json } from "@/lib/database.types";

export const metadata: Metadata = { title: "Audit Log" };

const PAGE_SIZE = 50;
type SP = Record<string, string | string[] | undefined>;
const one = (sp: SP, k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined)) ?? "";

const ACTIONS: Record<ActivityAction, { label: string; verb: string; tone: "neutral" | "primary" | "accent" | "warning" | "danger" }> = {
  create: { label: "Created", verb: "added", tone: "accent" },
  update: { label: "Edited", verb: "edited", tone: "primary" },
  delete: { label: "Deleted", verb: "deleted", tone: "danger" },
  archive: { label: "Archived", verb: "archived", tone: "warning" },
  unarchive: { label: "Restored", verb: "restored", tone: "accent" },
  check_out: { label: "Checked out", verb: "checked out", tone: "primary" },
  check_in: { label: "Checked in", verb: "checked in", tone: "accent" },
  photo_upload: { label: "Photo", verb: "uploaded a photo to", tone: "neutral" },
  login: { label: "Sign-in", verb: "signed in", tone: "neutral" },
  logout: { label: "Sign-out", verb: "signed out", tone: "neutral" },
};

const ENTITIES: Record<string, string> = {
  costumes: "Costume",
  costume_pieces: "Costume piece",
  costume_tags: "Costume tag",
  piece_sizes: "Piece size",
  piece_colors: "Piece color",
  piece_materials: "Piece material",
  piece_measurements: "Measurement",
  photos: "Photo",
  list_entries: "List entry",
  dancers: "Dancer",
  classes: "Class",
  class_members: "Class member",
  checkouts: "Check-out",
  checkout_items: "Check-out item",
  checkin_events: "Check-in",
  profiles: "User",
};

const HIDDEN_KEYS = new Set(["id", "created_at", "updated_at", "created_by", "updated_by", "storage_path", "thumb_path", "sort_order"]);

function fieldLabel(key: string) {
  const s = key.replace(/_id$/, "").replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function showValue(v: Json | undefined, names: Record<string, string>): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "string") {
    if (UUID_RE.test(v)) return names[v] ?? "";
    if (/^\d{4}-\d{2}-\d{2}($|T)/.test(v)) return formatDate(v);
    return v;
  }
  if (typeof v === "number") return String(v);
  return JSON.stringify(v);
}

function when(ts: string) {
  return new Date(ts).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
}

export default function ActivityPage({ searchParams }: PageProps<"/activity">) {
  return (
    <PageFrame>
      <PageHeader title="Audit Log" description="Everything every user has done: every add, edit, delete, check-out, check-in, sign-in, and sign-out." />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Feed searchParams={searchParams} />
      </Suspense>
    </PageFrame>
  );
}

async function Feed({ searchParams }: { searchParams: PageProps<"/activity">["searchParams"] }) {
  await requireSuperAdmin();
  const sp = (await searchParams) as SP;
  const supabase = await createClient();

  const user = one(sp, "user");
  const action = one(sp, "action");
  const entity = one(sp, "entity");
  const from = one(sp, "from");
  const to = one(sp, "to");
  const page = Math.max(1, Math.min(40, parseInt(one(sp, "page") || "1", 10) || 1));
  const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

  let query = supabase
    .from("activity_log")
    .select("id, occurred_at, user_id, user_name, action, entity_type, entity_id, entity_name, before, after", { count: "exact" })
    .order("occurred_at", { ascending: false })
    .order("id", { ascending: false })
    .range(0, page * PAGE_SIZE - 1);
  if (UUID_RE.test(user)) query = query.eq("user_id", user);
  if (action in ACTIONS) query = query.eq("action", action as ActivityAction);
  if (entity in ENTITIES) query = query.eq("entity_type", entity);
  if (isDate(from)) query = query.gte("occurred_at", `${from}T00:00:00-05:00`);
  if (isDate(to)) query = query.lte("occurred_at", `${to}T23:59:59.999-05:00`);

  const [{ data, error, count }, { data: users }] = await Promise.all([
    query,
    supabase.from("profiles").select("id, full_name, email").order("full_name"),
  ]);
  if (error) return <p className="rounded-xl bg-danger-soft p-4 text-sm text-danger">Couldn&apos;t load the log: {error.message}</p>;
  const rows = data ?? [];

  // Resolve ids inside the diffs (list entries, people, costumes) to names.
  const ids = new Set<string>();
  for (const r of rows) {
    for (const side of [r.before, r.after]) {
      if (side && typeof side === "object" && !Array.isArray(side)) {
        for (const [k, v] of Object.entries(side)) if (!HIDDEN_KEYS.has(k) && typeof v === "string" && UUID_RE.test(v)) ids.add(v);
      }
    }
  }
  const names: Record<string, string> = {};
  for (const u of users ?? []) names[u.id] = u.full_name || u.email;
  const idList = [...ids].filter((id) => !names[id]);
  if (idList.length) {
    const [le, da, cl, co, pc] = await Promise.all([
      supabase.from("list_entries").select("id, name").in("id", idList),
      supabase.from("dancers").select("id, full_name").in("id", idList),
      supabase.from("classes").select("id, name").in("id", idList),
      supabase.from("costumes").select("id, title").in("id", idList),
      supabase.from("costume_pieces").select("id, item:list_entries!costume_pieces_item_id_fkey(name), costume:costumes(title)").in("id", idList),
    ]);
    for (const r of le.data ?? []) names[r.id] = r.name;
    for (const r of da.data ?? []) names[r.id] = r.full_name;
    for (const r of cl.data ?? []) names[r.id] = r.name;
    for (const r of co.data ?? []) names[r.id] = r.title;
    for (const r of pc.data ?? []) names[r.id] = [r.costume?.title, r.item?.name].filter(Boolean).join(" · ") || "Piece";
  }

  const filtered = Boolean(user || action || entity || from || to);
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ user, action, entity, from, to })) if (v) params.set(k, v);
  params.set("page", String(page + 1));

  return (
    <>
      <Form action="/activity" className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-border bg-surface p-3 lg:grid-cols-6">
        <Select name="user" defaultValue={user} aria-label="User">
          <option value="">All users</option>
          {(users ?? []).map((u) => (
            <option key={u.id} value={u.id}>
              {u.full_name || u.email}
            </option>
          ))}
        </Select>
        <Select name="action" defaultValue={action} aria-label="Action">
          <option value="">All actions</option>
          {Object.entries(ACTIONS).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </Select>
        <Select name="entity" defaultValue={entity} aria-label="Record type">
          <option value="">All record types</option>
          {Object.entries(ENTITIES).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <input type="date" name="from" defaultValue={from} aria-label="From date" className={inputClasses} />
        <input type="date" name="to" defaultValue={to} aria-label="To date" className={inputClasses} />
        <div className="flex gap-2">
          <button type="submit" className={buttonClasses("primary", "md", "flex-1")}>
            Filter
          </button>
          {filtered ? (
            <Link href="/activity" className={buttonClasses("ghost", "md")}>
              Clear
            </Link>
          ) : null}
        </div>
      </Form>

      {rows.length === 0 ? (
        <EmptyState icon={History} title={filtered ? "No matching activity" : "No activity yet"}>
          {filtered ? "Try a wider date range or fewer filters." : "Changes, check-outs, and sign-ins will appear here as they happen."}
        </EmptyState>
      ) : (
        <>
          <p className="mb-2 text-xs text-subtle">
            Showing {rows.length} of {count ?? rows.length}
          </p>
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {rows.map((r) => {
              const meta = ACTIONS[r.action];
              const before = (r.before && typeof r.before === "object" && !Array.isArray(r.before) ? r.before : {}) as Record<string, Json>;
              const after = (r.after && typeof r.after === "object" && !Array.isArray(r.after) ? r.after : {}) as Record<string, Json>;
              const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => !HIDDEN_KEYS.has(k));
              const isUpdate = r.before !== null && r.after !== null;
              const unresolved = (v: Json | undefined) => typeof v === "string" && UUID_RE.test(v) && !names[v];
              const shown = keys.filter((k) => {
                if (isUpdate) return !(unresolved(before[k]) && unresolved(after[k]));
                const v = (r.after ? after : before)[k];
                return v !== null && v !== "" && v !== false && !unresolved(v);
              });
              const summary = (
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                  <span className="min-w-0 text-sm">
                    <span className="font-medium">{r.user_name || "Someone"}</span>{" "}
                    <span className="text-muted">
                      {meta.verb}
                      {["login", "logout", "check_in", "check_out"].includes(r.action) ? "" : ` ${(ENTITIES[r.entity_type] ?? r.entity_type).toLowerCase()}`}
                    </span>{" "}
                    {!["login", "logout"].includes(r.action) && r.entity_name ? <span className="font-medium">{r.entity_name}</span> : null}
                  </span>
                  <span className="ml-auto whitespace-nowrap text-xs text-subtle">{when(r.occurred_at)}</span>
                </div>
              );
              if (!shown.length) {
                return (
                  <li key={r.id} className="flex items-center gap-2 px-4 py-3">
                    {summary}
                    <span className="size-4" />
                  </li>
                );
              }
              return (
                <li key={r.id}>
                  <details className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 hover:bg-surface-2 [&::-webkit-details-marker]:hidden">
                      {summary}
                      <ChevronDown className="size-4 shrink-0 text-subtle transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="border-t border-border bg-surface-2/60 px-4 py-3">
                      <table className="w-full text-left text-sm">
                        <thead className="text-xs text-subtle">
                          <tr>
                            <th className="w-1/4 pb-1 font-medium">Field</th>
                            {isUpdate ? <th className="w-3/8 pb-1 font-medium">Before</th> : null}
                            <th className="pb-1 font-medium">{isUpdate ? "After" : r.after ? "Value" : "Was"}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {shown.map((k) => (
                            <tr key={k} className="align-top">
                              <td className="py-1 pr-3 text-muted">{fieldLabel(k)}</td>
                              {isUpdate ? <td className="break-words py-1 pr-3 text-danger line-through decoration-danger/40">{showValue(before[k], names)}</td> : null}
                              <td className={`break-words py-1 ${isUpdate ? "text-accent" : ""}`}>{showValue((r.after ? after : before)[k], names)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
          {count !== null && rows.length < count ? (
            <div className="mt-5 flex justify-center">
              <Link href={`/activity?${params}`} scroll={false} className={buttonClasses("secondary", "md")}>
                Show more
              </Link>
            </div>
          ) : null}
        </>
      )}
    </>
  );
}
