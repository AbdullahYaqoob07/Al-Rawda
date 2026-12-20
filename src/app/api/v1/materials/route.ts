import { z } from "zod";
import { access, discard, type Stored } from "@/server/materials";
import { apiError, json, noContent } from "@/server/http";
import type { Resource } from "@/lib/types";

const ids = z.array(z.string().min(1).max(120)).max(200);
const schema = z.object({
  id: z.uuid().optional(),
  title: z.string().trim().min(2).max(120),
  description: z.string().max(600).optional(),
  track: z.enum(["arabic", "quran"]).optional(),
  cohortIds: ids,
  lessonIds: ids,
  files: z.array(z.uuid()).min(1).max(10),
  recipients: z.array(z.tuple([z.email(), z.string().min(1).max(120)])).max(500),
});
const conflict = () => apiError(409, "conflict", "material", "This material changed. Refresh and try again.");

export async function GET(request: Request) {
  const ctx = await access(request);
  if (ctx instanceof Response) return ctx;
  const rows = await ctx.db
    .prepare(`SELECT resource FROM materials m WHERE ${ctx.condition}`)
    .bind(ctx.identity)
    .all<{ resource: string }>();
  return json(rows.results.map((r) => JSON.parse(r.resource)));
}

export async function POST(request: Request) {
  const ctx = await access(request);
  if (ctx instanceof Response) return ctx;
  const { db, user } = ctx;
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !(parsed.data.cohortIds.length + parsed.data.lessonIds.length))
    return apiError(422, "invalid", "material", "Check the material and audience.");
  const { recipients, files, id: existing, ...details } = parsed.data;
  const id = existing ?? crypto.randomUUID();
  const prior = existing
    ? await db.prepare("SELECT resource FROM materials WHERE id=? AND owner=?").bind(id, user.id).first<{ resource: string }>()
    : null;
  if (existing && !prior) return conflict();
  const list = JSON.stringify(files);
  const rows = await db
    .prepare(
      "SELECT * FROM material_files WHERE owner=? AND (material IS NULL OR material=?) AND id IN (SELECT value FROM json_each(?))",
    )
    .bind(user.id, id, list)
    .all<Stored>();
  if (rows.results.length !== files.length) return conflict();
  const now = new Date().toISOString();
  const resource: Resource = {
    ...details,
    id,
    uploadedBy: user.name,
    updatedAt: now,
    uploadedAt: prior ? JSON.parse(prior.resource).uploadedAt : now,
    files: files.map((fid) => JSON.parse(rows.results.find((r) => r.id === fid)!.descriptor)),
  };
  const grants = JSON.stringify(recipients.map(([email, learner]) => JSON.stringify([email.toLowerCase(), learner])));
  const [, , removed] = await db.batch<Stored>([
    db
      .prepare(
        "INSERT INTO materials VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET resource=excluded.resource,grants=excluded.grants WHERE owner=excluded.owner",
      )
      .bind(id, user.id, JSON.stringify(resource), grants),
    db
      .prepare("UPDATE material_files SET material=? WHERE owner=? AND material IS NULL AND id IN (SELECT value FROM json_each(?))")
      .bind(id, user.id, list),
    db
      .prepare("DELETE FROM material_files WHERE material=? AND owner=? AND id NOT IN (SELECT value FROM json_each(?)) RETURNING *")
      .bind(id, user.id, list),
  ]);
  await cleanup(ctx.env, removed.results);
  return json(resource);
}

export async function DELETE(request: Request) {
  const ctx = await access(request);
  if (ctx instanceof Response) return ctx;
  const id = new URL(request.url).searchParams.get("id");
  const [removed] = await ctx.db.batch<Stored>([
    ctx.db.prepare("DELETE FROM material_files WHERE material=? AND owner=? RETURNING *").bind(id, ctx.user.id),
    ctx.db.prepare("DELETE FROM materials WHERE id=? AND owner=?").bind(id, ctx.user.id),
  ]);
  await cleanup(ctx.env, removed.results);
  return noContent();
}

async function cleanup(env: CloudflareEnv, files: Stored[]) {
  await Promise.all(files.map((f) => discard(env, f).catch(() => console.error("Material cleanup failed", f.id))));
}
