import { DEMO } from "./fixtures";
import { ApiError, getState, mutate, ready } from "./store";
import type { ServerUser } from "./auth-client";

// Browser-only sample accounts. These credentials never grant a server session.
export async function demoPassword(email: string, password: string, mode: "login" | "setup" | "recovery") {
  await ready();
  const role: ServerUser["role"] = DEMO.invitedTeachers.includes(email) ? "teacher" : "family";
  const key = role + ":" + email;
  const stored = getState().demo.passwords?.[key];
  const denied = () => new ApiError("invalid", "Incorrect email or password.");
  // Teachers are invited, never self-registered. They set a first password through Forgot password.
  if (mode === "setup" && (stored || role === "teacher")) throw new ApiError("conflict", "An account can’t be created with this email. Sign in, or use Forgot password.");
  if (!stored && (mode === "login" || (mode === "recovery" && role !== "teacher"))) throw denied();
  const salt = mode === "login" ? stored!.salt : crypto.randomUUID();
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: 600000 }, material, 256);
  const hash = btoa(String.fromCharCode(...new Uint8Array(bits)));
  if (mode === "login") {
    if (stored?.hash !== hash) throw denied();
  } else {
    await mutate((d) => {
      d.demo.passwords ??= {};
      d.demo.passwords[key] = { salt, hash };
    });
  }
  return { id: "", role, email, name: role === "teacher" ? DEMO.teacherName : "" };
}
