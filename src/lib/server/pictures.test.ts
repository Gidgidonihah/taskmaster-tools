import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { expect, test } from "vitest";
import { copyPicture, pictureFolder, picturePath, removePicture, savePicture } from "./pictures.ts";

const dataDir = () => mkdtempSync(join(tmpdir(), "tm-pictures-"));

test("a picture is stored as a square without the camera's details", async () => {
  const dir = dataDir();
  const photo = await sharp({
    create: { width: 2000, height: 1000, channels: 3, background: "#804020" },
  })
    .withExif({ IFD0: { Copyright: "kept out" } })
    .jpeg()
    .toBuffer();

  const name = await savePicture(new Blob([photo]), dir);
  const stored = await sharp(picturePath(dir, name)).metadata();
  expect(stored).toMatchObject({ format: "webp", width: 512, height: 512 });
  expect(stored.exif).toBeUndefined();

  const copy = copyPicture(dir, name);
  expect(readdirSync(pictureFolder(dir)).sort()).toEqual([name, copy].sort());
  removePicture(dir, `../../${name}`);
  expect(readdirSync(pictureFolder(dir))).toEqual([copy]);
});

test("a file that is not a picture is refused", async () => {
  await expect(savePicture(new Blob(["not a picture"]), dataDir())).rejects.toThrow();
});
