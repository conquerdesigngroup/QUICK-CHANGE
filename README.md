# Quick Change

Costume inventory and check-out for the dance studio. Next.js (App Router) + Tailwind + Supabase, hosted on Vercel.

## Status

Stage 1 build steps 1 to 10 are done and tested end to end against a local Supabase stack.

| Step | What | State |
| --- | --- | --- |
| 1 | Scaffold, theme (dark default, light, per user), responsive shell | Done |
| 2 | Auth, roles, admin Users page | Done |
| 3 | Schema, RLS, activity triggers | Done |
| 4 | Manage Lists (add, rename, reorder, archive, admin delete) | Done |
| 5 | Costumes and pieces with sizes, quantities, measurements | Done |
| 6 | Photo uploads (resized in the browser) and galleries | Done |
| 7 | Search (Postgres full text) and filters | Done |
| 8 | Dancers and Classes | Done |
| 9 | Check-out and check-in with partial returns and per-dancer assignment | Done |
| 10 | Activity Log with filters and field-level before/after | Done |
| 11 | Deploy to Vercel on quickchange.app | Needs the GitHub repo and Supabase project |

## Setup

1. Create a Supabase project. Apply the migration and seed:
   ```bash
   npx supabase link --project-ref <ref>
   npx supabase db push          # applies supabase/migrations
   psql "$DB_URL" -f supabase/seed.sql   # starter sizes, size fields, conditions
   ```
2. In Supabase **Authentication → Sign In / Providers**, turn **off** "Allow new users to sign up".
3. `cp .env.example .env.local` and fill in the URL, publishable key, and secret key.
4. Create the first admin (the first account is always made admin):
   ```bash
   node --env-file=.env.local scripts/create-admin.mjs "Your Name" you@example.com 'a-strong-password'
   ```
5. `npm install && npm run dev`

On Vercel, add the same three env vars. `SUPABASE_SECRET_KEY` is server-only.

### Local Supabase

`npx supabase start` runs the whole stack in Docker, applies the migration and seed. Use the printed URL and keys in `.env.local`.

## Data model

| Table | Purpose |
| --- | --- |
| `profiles` | One per auth user: name, email, role (`admin` / `team_member`), theme, active |
| `list_entries` | Every Manage Lists list in one table, keyed by `list_type` (category, style, tag, character, item, color, material, size, size_field, location, condition). Has `sort_order`, `archived`, `swatch_hex`, `unit`, and a reserved `photo_path` |
| `costumes` | Top-level record. List fields are ids into `list_entries` |
| `costume_tags` | Costume ↔ tag |
| `costume_pieces` | Pieces of a costume (item type from list) |
| `piece_colors`, `piece_materials` | Multi-select per piece |
| `piece_sizes` | Quantity by size per piece |
| `piece_size_measurements` | Optional measurements per size row, by size field |
| `photos` | Polymorphic (`owner_type` costume / piece / list_entry), one cover per owner, private `photos` storage bucket |
| `dancers`, `classes`, `class_members` | Recipients |
| `checkouts` | One check-out to a dancer or a class, with event and dates |
| `checkout_items` | Each costume / piece / size / quantity out, optional per-dancer assignment |
| `checkin_events` | Each return. Partial returns are several events; `quantity_returned` is kept in sync |
| `costume_stock` (view) | Total quantity, quantity out, and status: available / partially_checked_out / checked_out |
| `costume_search` | tsvector per costume across costume, piece, and list text; refreshed by triggers, including on list renames |
| `activity_log` | Append-only feed: user, action, entity, before/after of changed fields. Admin-read only |

### Rules enforced by the database

- List fields must point at the right list type (trigger-checked).
- Deleting a list entry that's in use is blocked (`ON DELETE RESTRICT`). Archive instead.
- Team members can do everything except permanently delete records or list entries, manage users, and read the activity log. They can remove attachments (tags, colors, materials, size rows, measurements, photos, pieces, class memberships) so editing works.
- Deactivated users see nothing, even with a live token.
- Non-admins can only change their own name and theme.

`supabase/tests/behavior_test.sql` exercises these rules on plain Postgres (with `stub_supabase.sql`).

## Bulk import

`scripts/import-costumes.mjs` loads costumes from a CSV file. It signs in as a real
user, so permissions and the activity log apply. See `supabase/sample/costumes.csv`
for the format (one row per piece and size; rows that share a title become one costume).

```bash
QC_EMAIL=you@studio.com QC_PASSWORD='...' \
  node --env-file=.env.local scripts/import-costumes.mjs supabase/sample/costumes.csv --dry-run
```

Drop `--dry-run` to write. Costumes whose title already exists are skipped, so it is safe to re-run.
