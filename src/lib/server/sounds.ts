import { readdirSync } from "node:fs";

const AUDIO = /\.(mp3|m4a|ogg|wav)$/i;

/** The audio files of a folder, by name. None when the folder is missing. */
export function soundFiles(folder: string): string[] {
  try {
    return readdirSync(folder)
      .filter((file) => AUDIO.test(file))
      .sort();
  } catch {
    return [];
  }
}

/** A file as the host reads it: "air-horn.mp3" is "air horn". */
export const soundLabel = (file: string) => file.replace(AUDIO, "").replaceAll(/[-_]+/g, " ");
