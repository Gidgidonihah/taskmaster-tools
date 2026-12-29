// Each function reads one environment variable. It returns the value to use,
// or throws an error that says what is wrong. SvelteKit runs them when the
// app starts (see src/env.ts), so a wrong value stops the start.

const MIN_PASSWORD_LENGTH = 8;

// Compose passes an unset variable as an empty string.
const given = (value: string | undefined) => value?.trim() || undefined;

/** Who may create games. Unset means anyone, which suits a demo server. */
export function adminPassword(value: string | undefined): string | undefined {
  const password = given(value);
  if (password && password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD must have at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  return password;
}

/** Games older than this are deleted. Unset means games are kept. */
export function gameTtlHours(value: string | undefined): number | undefined {
  const text = given(value);
  if (text === undefined) return undefined;
  const hours = Number(text);
  if (!(hours > 0 && Number.isFinite(hours))) {
    throw new Error(`GAME_TTL_HOURS must be a number above 0, and it is "${text}".`);
  }
  return hours;
}

/** Whether players can have pictures. */
export function uploads(value: string | undefined): boolean {
  const text = given(value) ?? "on";
  if (text !== "on" && text !== "off") {
    throw new Error(`UPLOADS must be "on" or "off", and it is "${text}".`);
  }
  return text === "on";
}

/** The folder that holds the database and the uploaded pictures. */
export function dataDir(value: string | undefined): string {
  return given(value) ?? "data";
}

/** The folder with the show's look and sounds. It may be missing. */
export function materialDir(value: string | undefined): string {
  return given(value) ?? "material";
}
