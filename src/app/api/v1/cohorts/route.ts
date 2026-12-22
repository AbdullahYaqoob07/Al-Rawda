import { cohortSchema, newCohort } from "@/lib/cohorts";
import { account, resolveAuth } from "@/server/auth";
import { apiError, isAllowedOrigin, json, serviceUnavailable } from "@/server/http";

export async function GET(request: Request) {
  const ctx = resolveAuth();
  if (ctx.mode !== "server") return serviceUnavailable();
  if (!(await account(ctx.auth, request.headers))) return apiError(401, "unauthenticated", "session", "Sign in first.");
  const rows = await ctx.auth.db.prepare("SELECT details FROM cohorts ORDER BY rowid").all<{ details: string }>();
  return json(rows.results.map(({ details }) => JSON.parse(details)));
}

export async function POST(request: Request) {
  const ctx = resolveAuth();
  if (ctx.mode !== "server") return serviceUnavailable();
  const user = await account(ctx.auth, request.headers);
  if (user?.role !== "teacher" || !isAllowedOrigin(request, ctx.settings.ownOrigins))
    return apiError(403, "forbidden", "teacher", "Teacher access required.");
  const result = cohortSchema.safeParse(await request.json().catch(() => null));
  if (!result.success) return apiError(422, "invalid", "cohort", "Check the cohort details.");
  const cohort = newCohort(result.data);
  await ctx.auth.db.prepare("INSERT INTO cohorts(id,created_by,details) VALUES(?,?,?)")
    .bind(cohort.id, user.id, JSON.stringify(cohort)).run();
  return json(cohort, { status: 201 });
}
