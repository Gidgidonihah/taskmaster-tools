import { expect, test } from "vitest";
import { adminKey, hashPassword, sameText, verifyPassword } from "./passwords.ts";

test("a password matches its own hash and no other", () => {
  const stored = hashPassword("hunter22");
  expect(stored).not.toContain("hunter22");
  expect(verifyPassword("hunter22", stored)).toBe(true);
  expect(verifyPassword("hunter23", stored)).toBe(false);
});

test("the same password hashes differently each time", () => {
  expect(hashPassword("hunter22")).not.toBe(hashPassword("hunter22"));
});

test.each(["", "plain", "bcrypt:aa:bb", "scrypt::", "scrypt:00:00"])(
  "a stored value of %j matches nothing",
  (stored) => {
    expect(verifyPassword("hunter22", stored)).toBe(false);
  },
);

test("the admin key changes with the password", () => {
  expect(adminKey("first password")).toBe(adminKey("first password"));
  expect(adminKey("first password")).not.toBe(adminKey("second password"));
  expect(adminKey("first password")).not.toContain("first");
});

test("texts are compared whatever their lengths", () => {
  expect(sameText("abc", "abc")).toBe(true);
  expect(sameText("abc", "abcd")).toBe(false);
});
