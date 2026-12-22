import { ApiError, getState, update } from "./store";
import { reachFor } from "./materials";
import type { Asset, Resource } from "./types";
import type { ResourceInput } from "./actions";

async function call<T>(path = "", init?: RequestInit): Promise<T> {
  const res = await fetch("/api/v1/materials" + path, { cache: "no-store", ...init });
  const body = res.status === 204 ? null : ((await res.json()) as { data: T; error?: { message: string } });
  if (!res.ok) throw new ApiError("failed", body?.error?.message || "Couldn’t load materials. Try again.");
  return body?.data as T;
}

let revision = 0;
export async function loadMaterials(signal: AbortSignal) {
  const current = ++revision;
  const resources = await call<Resource[]>("", { signal });
  if (signal.aborted || current !== revision) return;
  update((d) => {
    d.resources = resources;
  });
}

export async function publish(input: ResourceInput) {
  const state = getState();
  const added: Asset[] = [];
  try {
    for (const file of input.newFiles) {
      if (/\.(mp4|mov|webm)$/i.test(file.name) || file.type.startsWith("video/")) {
        const { asset, url } = await call<{ asset: Asset; url: string }>("/files", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: file.name, byteCount: file.size }),
        });
        added.push(asset);
        const response = await fetch(url, { method: "PUT", body: file, credentials: "omit", referrerPolicy: "no-referrer" });
        if (!response.ok) throw new ApiError("failed", "The video upload failed. Try again.");
        continue;
      }
      const body = new FormData();
      body.append("file", file);
      added.push(await call<Asset>("/files", { method: "POST", body }));
    }
    const { id, title, description, track, cohortIds, lessonIds } = input;
    const files = [...input.keepFiles, ...added].map((f) => f.id);
    const recipients = state.enrollments.flatMap((e) => {
      const email = state.families.find((f) => f.id === e.familyId)?.email;
      return email && e.status === "confirmed" && e.cohortId && reachFor(state, input, e.cohortId) ? [[email, e.learnerId]] : [];
    });
    const resource = await call<Resource>("", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, title, description, track, cohortIds, lessonIds, files, recipients }),
    });
    revision++;
    update((d) => {
      d.resources = [resource, ...d.resources.filter((r) => r.id !== resource.id)];
    });
    return resource;
  } catch (error) {
    await Promise.allSettled(added.map((a) => call("/files?id=" + a.id, { method: "DELETE" })));
    throw error;
  }
}

export async function withdraw(id: string) {
  await call("?id=" + encodeURIComponent(id), { method: "DELETE" });
  revision++;
  update((d) => {
    d.resources = d.resources.filter((r) => r.id !== id);
  });
}
