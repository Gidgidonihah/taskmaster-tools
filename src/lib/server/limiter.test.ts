import { expect, test } from "vitest";
import { createLimiter } from "./limiter.ts";

test("a key is blocked at the limit until the period has passed", () => {
  const limiter = createLimiter(2, 1000);
  expect(limiter.blocked("a", 0)).toBe(false);
  limiter.record("a", 0);
  limiter.record("a", 100);
  expect(limiter.blocked("a", 200)).toBe(true);
  // The first event counts for the whole period, and the second for 100 ms more.
  expect(limiter.blocked("a", 999)).toBe(true);
  expect(limiter.blocked("a", 1000)).toBe(false);
});

test("each key has its own count", () => {
  const limiter = createLimiter(1, 1000);
  limiter.record("a", 0);
  expect(limiter.blocked("a", 1)).toBe(true);
  expect(limiter.blocked("b", 1)).toBe(false);
});

test("asking does not count", () => {
  const limiter = createLimiter(1, 1000);
  for (let i = 0; i < 5; i++) expect(limiter.blocked("a", i)).toBe(false);
});
