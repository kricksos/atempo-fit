import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { drawExtendedExerciseImage } from "../src/components/extended-exercise-image.tsx";

const image = { naturalWidth: 400, naturalHeight: 300 };

function draw(width, height) {
  const calls = [];
  drawExtendedExerciseImage({ drawImage: (...args) => calls.push(args) }, image, width, height);
  return calls;
}

const wide = draw(800, 300);
assert.deepEqual(wide[0], [image, 0, 0, 1, 300, 0, 0, 200, 300]);
assert.deepEqual(wide[1], [image, 399, 0, 1, 300, 600, 0, 200, 300]);
assert.deepEqual(wide[2], [image, 200, 0, 400, 300]);

const tall = draw(400, 500);
assert.deepEqual(tall[0], [image, 0, 0, 400, 1, 0, 0, 400, 100]);
assert.deepEqual(tall[1], [image, 0, 299, 400, 1, 0, 400, 400, 100]);
assert.deepEqual(tall[2], [image, 0, 100, 400, 300]);

assert.deepEqual(draw(400, 300), [[image, 0, 0, 400, 300]]);
let pressSize;
for (const frame of ["start", "end"]) {
  const file = join("public", "exercises", "generated-illustrations", "dumbbell-bench-press", `${frame}.webp`);
  assert.equal((await sharp(file).metadata()).format, "webp");
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(info.width * 3, info.height * 4, `${frame}: la imagen debe ser 4:3`);
  if (pressSize) assert.deepEqual([info.width, info.height], pressSize);
  pressSize = [info.width, info.height];
  for (const fraction of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const y = Math.floor(info.height * fraction);
    for (const [outer, inner] of [[95, 96], [862, 863]]) {
      const a = (y * info.width + outer) * info.channels;
      const b = (y * info.width + inner) * info.channels;
      for (let channel = 0; channel < 3; channel++) {
        assert.ok(Math.abs(data[a + channel] - data[b + channel]) <= 8, `${frame}: fondo cortado en y=${y}`);
      }
    }
  }
}
const manifest = JSON.parse(await readFile(join("data", "generated-illustrations", "released.json"), "utf8"));
const domesticIds = Object.values(manifest).map((entry) => entry.id)
  .filter((id) => id.startsWith("backpack-") || id.startsWith("water-"));
assert.ok(domesticIds.length > 0, "Faltan las ilustraciones de material doméstico.");
for (const id of domesticIds) {
  const frames = await Promise.all(["start", "end"].map((frame) =>
    readFile(join("public", "exercises", "generated-illustrations", id, `${frame}.webp`))));
  const sizes = await Promise.all(frames.map((frame) => sharp(frame).metadata()));
  assert.notDeepEqual(frames[0], frames[1], `${id}: las posiciones deben ser diferentes`);
  assert.deepEqual([sizes[0].width, sizes[0].height], [sizes[1].width, sizes[1].height], id);
  assert.equal(sizes[0].format, "webp", id);
  assert.equal(sizes[0].width, Math.ceil(sizes[0].height * 4 / 3), id);
}
console.log("Fondos prolongados: pruebas correctas.");
