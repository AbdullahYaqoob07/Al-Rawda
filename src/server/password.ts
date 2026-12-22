import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, { N: 16384, r: 8, p: 5 }, (error, key) => error ? reject(error) : resolve(key));
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return ["scrypt-v1", salt, (await derive(password, salt)).toString("hex")].join("$");
}

export async function checkPassword(password: string, stored?: string) {
  const [version, salt, hash] = stored?.split("$") ?? [];
  const key = await derive(password, salt || "missing-account");
  return version === "scrypt-v1" && /^[a-f0-9]{64}$/.test(hash) && timingSafeEqual(key, Buffer.from(hash, "hex"));
}
