import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import { ADMIN_PASSWORD } from "../playwright.config.ts";

/**
 * Every test fails when its page logs an error. A script or style that the
 * security header blocks is logged as one, so this proves the app works under it.
 */
export const test = base.extend<{ failOnErrors: undefined }>({
  failOnErrors: [
    async ({ context, browserName }, use) => {
      const errors: string[] = [];
      // For each screenshot in WebKit, Playwright adds a style to the page, and the
      // security header refuses it. Chromium runs the same tests and still fails on one.
      const fromPlaywright = (text: string) =>
        browserName === "webkit" && text.startsWith("Refused to apply a stylesheet");
      // Every page of the test: a host's screen and a scoreboard are two.
      const watch = (page: Page) => {
        page.on("pageerror", (error) => errors.push(String(error)));
        page.on("console", (message) => {
          // A page that answers 400 or 404 on purpose is logged this way.
          const text = message.text();
          if (
            message.type() === "error" &&
            !text.startsWith("Failed to load resource") &&
            !fromPlaywright(text)
          ) {
            errors.push(`${text} (${message.location().url})`);
          }
        });
      };
      for (const open of context.pages()) watch(open);
      context.on("page", watch);
      await use(undefined);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** The accessibility scan. Run it on every state of every page. */
export async function scan(page: Page) {
  const result = await new AxeBuilder({ page }).analyze();
  expect(result.violations).toEqual([]);
}

/** A name that no other test uses. The tests share a server and run at the same time. */
export const unique = (name: string) => `${name} ${randomUUID().slice(0, 8)}`;

export async function signInAsAdmin(page: Page) {
  await page.goto("/host");
  await page.getByLabel("Admin password").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Create a game" })).toBeVisible();
}

/** Creates a game from the host page and returns its code. */
export async function createGame(page: Page, name: string, password?: string): Promise<string> {
  await page.goto("/host");
  await page.getByLabel("Name", { exact: true }).fill(name);
  if (password) await page.getByLabel(/^Password/).fill(password);
  await page.getByRole("button", { name: "Create game" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  return new URL(page.url()).pathname.split("/").pop() as string;
}
