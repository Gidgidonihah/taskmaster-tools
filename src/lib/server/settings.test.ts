import { expect, test } from "vitest";
import { adminPassword, dataDir, gameTtlHours, uploads } from "./settings.ts";

test("nothing set gives an open server that keeps its games", () => {
  expect(adminPassword(undefined)).toBeUndefined();
  expect(gameTtlHours(undefined)).toBeUndefined();
  expect(uploads(undefined)).toBe(true);
  expect(dataDir(undefined)).toBe("data");
});

test("empty values count as unset", () => {
  expect(adminPassword("")).toBeUndefined();
  expect(gameTtlHours(" ")).toBeUndefined();
  expect(uploads("")).toBe(true);
  expect(dataDir("")).toBe("data");
});

test("valid values are read", () => {
  expect(adminPassword("correct horse")).toBe("correct horse");
  expect(gameTtlHours("24")).toBe(24);
  expect(uploads("off")).toBe(false);
  expect(dataDir("/data")).toBe("/data");
});

test("a short admin password is refused", () => {
  expect(() => adminPassword("short")).toThrow(/ADMIN_PASSWORD/);
});

test.each(["0", "-1", "Infinity", "soon"])("a time to live of %s is refused", (ttl) => {
  expect(() => gameTtlHours(ttl)).toThrow(/GAME_TTL_HOURS/);
});

test("uploads must be on or off", () => {
  expect(() => uploads("yes")).toThrow(/UPLOADS/);
});
