#!/usr/bin/env node
// Bulk-load costumes from a CSV file. Signs in as a real user so permissions
// and the activity log apply exactly as they do in the app.
//
// Usage:
//   QC_EMAIL=you@studio.com QC_PASSWORD='...' \
//     node --env-file=.env.local scripts/import-costumes.mjs costumes.csv [--dry-run]
//
// Columns (header row required, extra columns ignored):
//   title*, category, style, character, show_name, show_year, location, condition,
//   cost, notes, tags, item, colors, materials, size, quantity, piece_notes, photo
// - One row per piece + size. Rows that share a title become one costume;
//   rows that share title + item become one piece with several sizes.
// - tags, colors, materials: separate several values with ";".
// - List values (category, item, size, ...) that don't exist yet are created.
// - photo: optional path to a JPG/PNG (relative to the CSV), used as the cover.
// - Costumes whose title already exists are skipped, so re-running is safe.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const file = args.find((a) => !a.startsWith("--"));
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const { QC_EMAIL: email, QC_PASSWORD: password } = process.env;

if (!file) fail("Usage: node --env-file=.env.local scripts/import-costumes.mjs costumes.csv [--dry-run]");
if (!url || !key) fail("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (e.g. in .env.local).");
if (!email || !password) fail("Set QC_EMAIL and QC_PASSWORD to the account that should own the import.");

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

/** Small RFC 4180 CSV parser (quoted fields, doubled quotes, newlines in quotes). */
function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  text = text.replace(/^﻿/, "");
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v.trim() !== "")) rows.push(row);
  const header = rows.shift().map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
  return rows.map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()])));
}

const multi = (v) => (v ?? "").split(";").map((s) => s.trim()).filter(Boolean);

const records = parseCsv(await readFile(file, "utf8"));
if (!records.length) fail("The CSV has no data rows.");
if (!("title" in records[0])) fail('The CSV needs a "title" column.');

// Group rows -> costumes -> pieces -> sizes
const costumes = new Map();
records.forEach((r, n) => {
  if (!r.title) return console.warn(`Row ${n + 2}: no title, skipped.`);
  const k = r.title.toLowerCase();
  if (!costumes.has(k)) costumes.set(k, { ...r, tags: new Set(), pieces: new Map() });
  const c = costumes.get(k);
  for (const f of ["category", "style", "character", "show_name", "show_year", "location", "condition", "cost", "notes", "photo"]) if (!c[f] && r[f]) c[f] = r[f];
  multi(r.tags).forEach((t) => c.tags.add(t));
  if (!r.item) return;
  const pk = r.item.toLowerCase();
  if (!c.pieces.has(pk)) c.pieces.set(pk, { item: r.item, notes: r.piece_notes ?? "", colors: new Set(), materials: new Set(), sizes: new Map() });
  const p = c.pieces.get(pk);
  multi(r.colors).forEach((v) => p.colors.add(v));
  multi(r.materials).forEach((v) => p.materials.add(v));
  if (r.size) p.sizes.set(r.size.toLowerCase(), { size: r.size, quantity: (p.sizes.get(r.size.toLowerCase())?.quantity ?? 0) + Math.max(0, parseInt(r.quantity || "1", 10) || 0) });
});

const supabase = createClient(url, key, { auth: { persistSession: false } });
const signIn = await supabase.auth.signInWithPassword({ email, password });
if (signIn.error) fail(`Sign-in failed: ${signIn.error.message}`);

const { data: entries, error: listError } = await supabase.from("list_entries").select("id, list_type, name");
if (listError) fail(`Couldn't read lists: ${listError.message}`);
const lists = new Map(entries.map((e) => [`${e.list_type}:${e.name.toLowerCase()}`, e.id]));
let createdEntries = 0;

async function entry(type, name) {
  if (!name) return null;
  const k = `${type}:${name.toLowerCase()}`;
  if (lists.has(k)) return lists.get(k);
  if (dryRun) { lists.set(k, `new-${k}`); createdEntries++; return lists.get(k); }
  const { data, error } = await supabase.from("list_entries").insert({ list_type: type, name }).select("id").single();
  if (error) throw new Error(`Couldn't add ${type} "${name}": ${error.message}`);
  lists.set(k, data.id);
  createdEntries++;
  return data.id;
}

const { data: existing } = await supabase.from("costumes").select("title");
const have = new Set((existing ?? []).map((c) => c.title.toLowerCase()));

let added = 0, skipped = 0, failed = 0;
for (const c of costumes.values()) {
  if (have.has(c.title.toLowerCase())) { skipped++; console.log(`= ${c.title} (already exists, skipped)`); continue; }
  try {
    const pieces = [];
    for (const p of c.pieces.values()) {
      const sizes = [];
      for (const s of p.sizes.values()) sizes.push({ size_id: await entry("size", s.size), quantity: s.quantity, measurements: {} });
      const color_ids = [], material_ids = [];
      for (const v of p.colors) color_ids.push(await entry("color", v));
      for (const v of p.materials) material_ids.push(await entry("material", v));
      pieces.push({ item_id: await entry("item", p.item), notes: p.notes, color_ids, material_ids, sizes });
    }
    const tag_ids = [];
    for (const t of c.tags) tag_ids.push(await entry("tag", t));
    const payload = {
      title: c.title,
      character_id: await entry("character", c.character),
      category_id: await entry("category", c.category),
      style_id: await entry("style", c.style),
      location_id: await entry("location", c.location),
      condition_id: await entry("condition", c.condition),
      show_name: c.show_name || null,
      show_year: c.show_year ? parseInt(c.show_year, 10) || null : null,
      cost: c.cost ? parseFloat(c.cost.replace(/[$,]/g, "")) || null : null,
      notes: c.notes || null,
      tag_ids,
      pieces,
    };
    if (dryRun) { added++; console.log(`+ ${c.title} (${pieces.length} piece${pieces.length === 1 ? "" : "s"})`); continue; }
    const { data: id, error } = await supabase.rpc("save_costume", { p: payload });
    if (error) throw new Error(error.message);
    if (c.photo) {
      const src = path.resolve(path.dirname(file), c.photo);
      const body = await readFile(src);
      const ext = path.extname(src).toLowerCase() === ".png" ? "png" : "jpg";
      const storage_path = `costumes/${id}/${randomUUID()}.${ext}`;
      const up = await supabase.storage.from("photos").upload(storage_path, body, { contentType: ext === "png" ? "image/png" : "image/jpeg", cacheControl: "31536000" });
      if (up.error) console.warn(`  photo for ${c.title} not uploaded: ${up.error.message}`);
      else await supabase.from("photos").insert({ owner_type: "costume", owner_id: id, storage_path, thumb_path: storage_path, is_cover: true, sort_order: 0 });
    }
    added++;
    console.log(`+ ${c.title}`);
  } catch (e) {
    failed++;
    console.error(`! ${c.title}: ${e.message}`);
  }
}

console.log(`\n${dryRun ? "Dry run. Would add" : "Added"} ${added} costume${added === 1 ? "" : "s"}, skipped ${skipped}, failed ${failed}. ${dryRun ? "Would create" : "Created"} ${createdEntries} new list ${createdEntries === 1 ? "entry" : "entries"}.`);
process.exit(failed ? 1 : 0);
