import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 32;

/** A salted scrypt hash, as "scrypt:salt:hash" in hex. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  // ponytail: scryptSync blocks the server for about 50 ms. Use the async form if sign-ins ever queue.
  const hash = scryptSync(password, salt, KEY_LENGTH);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [scheme, salt, hash] = stored.split(":");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== KEY_LENGTH) return false;
  return timingSafeEqual(scryptSync(password, Buffer.from(salt, "hex"), KEY_LENGTH), expected);
}

/**
 * What an admin session stores in place of the admin password. A session
 * stops being admin when the password in the environment changes.
 */
export function adminKey(password: string): string {
  return createHash("sha256").update(`tm-tools admin:${password}`).digest("hex");
}

/** Compares two strings in a time that does not depend on where they differ. */
export function sameText(a: string, b: string): boolean {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}
