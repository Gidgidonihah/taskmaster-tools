import { randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { basename, extname, join } from "node:path";
import sharp from "sharp";

// basename everywhere keeps a stored name from pointing outside the folder.
export const pictureFolder = (dataDir: string) => join(dataDir, "uploads", "players");
export const picturePath = (dataDir: string, name: string) =>
  join(pictureFolder(dataDir), basename(name));

/**
 * Stores an uploaded picture and returns its file name. The picture is made
 * upright, cut to a square of 512 pixels and saved again, which removes the
 * place and camera details a phone puts in a photo. Throws for a file that is
 * not a picture.
 */
export async function savePicture(file: Blob, dataDir: string): Promise<string> {
  const picture = await sharp(Buffer.from(await file.arrayBuffer()))
    .rotate()
    .resize(512, 512, { fit: "cover" })
    .webp({ quality: 82 })
    .toBuffer();
  const name = `${randomUUID()}.webp`;
  mkdirSync(pictureFolder(dataDir), { recursive: true });
  await sharp(picture).toFile(picturePath(dataDir, name));
  return name;
}

export function removePicture(dataDir: string, name: string | null) {
  if (name) rmSync(picturePath(dataDir, name), { force: true });
}

/** Copies a picture, so that each game owns its files. Returns the new name. */
export function copyPicture(dataDir: string, name: string): string {
  const copy = `${randomUUID()}${extname(name)}`;
  copyFileSync(picturePath(dataDir, name), picturePath(dataDir, copy));
  return copy;
}
