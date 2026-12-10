import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "data", "generated-illustrations", "source");
const output = path.join(root, "public", "exercises", "generated-illustrations");
const released = JSON.parse(await readFile(path.join(root, "data", "generated-illustrations", "released.json"), "utf8"));
const jobs = [
  { id: "chest-supported-rear-delt-fly", file: "dumbbells-and-curl.png", top: 45, height: 309, halfWidth: 512, mask: true },
  { id: "low-incline-rear-delt-fly", file: "dumbbells-and-curl.png", top: 405, height: 284, halfWidth: 512, mask: true },
  { id: "cable-preacher-curl", file: "dumbbells-and-curl.png", top: 738, height: 326, halfWidth: 512, mask: true },
  { id: "overhead-bar-triceps", file: "overhead-bar-triceps.png", top: 0, height: 1024, halfWidth: 768, mask: false },
  { id: "machine-reverse-hyperextension", file: "machine-reverse-hyperextension.png", top: 0, height: 1024, halfWidth: 768, mask: false },
  { id: "cable-shoulder-press", file: "cable-shoulder-press.png", top: 0, height: 887, halfWidth: 887, mask: false },
  { id: "dumbbell-bench-press", file: "dumbbell-bench-press.png", top: 145, height: 720, halfWidth: 768, mask: false, extendEdges: true },
  { id: "raised-cable-row", file: "raised-cable-row.png", top: 0, height: 887, halfWidth: 887, mask: false },
  { id: "cable-external-rotation", file: "external-rotation.png", top: 1117, height: 419, halfWidth: 512, mask: false },
  { id: "thigh-supported-dumbbell-row", file: "thigh-supported-dumbbell-row.png", top: 150, height: 680, halfWidth: 768, mask: false, extendEdges: true },
  { id: "backpack-front-squat", file: "backpack-front-squat.png", top: 0, height: 900, halfWidth: 768, mask: false, extendEdges: true },
  { id: "backpack-romanian-deadlift", file: "backpack-romanian-deadlift.png", top: 0, height: 900, halfWidth: 768, mask: false, extendEdges: true },
  { id: "water-jug-squat", file: "water-jug-squat.png", top: 0, height: 900, halfWidth: 768, mask: false, extendEdges: true },
  { id: "water-jug-hip-hinge", file: "water-jug-hip-hinge.png", top: 0, height: 900, halfWidth: 768, mask: false, extendEdges: true },
  { id: "water-jug-thigh-supported-row", file: "water-jug-thigh-supported-row.png", top: 0, height: 900, halfWidth: 768, mask: false, extendEdges: true },
  { id: "water-bottle-curl", file: "water-bottle-curl.png", top: 0, height: 900, halfWidth: 768, mask: false, extendEdges: true },
  { id: "water-bottle-floor-press", file: "water-bottle-floor-press.png", top: 180, height: 580, halfWidth: 768, mask: false, extendEdges: true },
  { id: "water-bottle-shoulder-press", file: "water-bottle-shoulder-press.png", top: 0, height: 920, halfWidth: 768, mask: false, extendEdges: true },
  { id: "water-bottle-triceps-extension", file: "water-bottle-triceps-extension.png", top: 0, height: 900, halfWidth: 768, mask: false, extendEdges: true },
  { id: "backpack-reverse-lunge", file: "backpack-reverse-lunge.png", top: 0, height: 900, halfWidth: 768, mask: false, extendEdges: true },
  { id: "backpack-glute-bridge", file: "backpack-glute-bridge.png", top: 180, height: 580, halfWidth: 768, mask: false, extendEdges: true },
  { id: "backpack-calf-raise", file: "backpack-calf-raise.png", top: 0, height: 900, halfWidth: 768, mask: false, extendEdges: true },
];

const ids = Object.values(released).map((entry) => entry.id).sort();
if (JSON.stringify(ids) !== JSON.stringify(jobs.map((job) => job.id).sort())) throw new Error("Las ilustraciones publicadas no coinciden con los originales preparados.");

for (const job of jobs) {
  const image = path.join(source, job.file);
  const metadata = await sharp(image).metadata();
  if (metadata.width !== job.halfWidth * 2 || !metadata.height || job.top + job.height > metadata.height) {
    throw new Error(`Tamaño inesperado en ${job.file}`);
  }
  await mkdir(path.join(output, job.id), { recursive: true });
  for (const [index, frameName] of ["start", "end"].entries()) {
    const left = index * job.halfWidth + (index ? 1 : 0);
    const width = job.halfWidth - 1;
    let frame = await sharp(image).extract({ left, top: job.top, width, height: job.height }).png().toBuffer();
    if (job.mask) {
      const mask = Buffer.from(`<svg width="${width}" height="60"><rect x="14" y="5" width="93" height="45" fill="#030508"/></svg>`);
      frame = await sharp(frame).composite([{ input: mask, top: 0, left: 0 }]).png().toBuffer();
    }
    const canvasWidth = Math.max(width, Math.ceil(job.height * 4 / 3));
    const canvasHeight = Math.max(job.height, Math.ceil(width * 3 / 4));
    const prepared = sharp(frame);
    if (job.extendEdges) {
      const horizontal = canvasWidth - width;
      const vertical = canvasHeight - job.height;
      if (vertical !== 0 || horizontal < 2) throw new Error(`No se puede prolongar el fondo de ${job.id}.`);
      const left = Math.floor(horizontal / 2);
      const right = Math.ceil(horizontal / 2);
      const stripWidth = Math.min(24, width);
      const leftStrip = await sharp(frame).extract({ left: 0, top: 0, width: stripWidth, height: job.height })
        .flop().resize(left, job.height, { fit: "fill" }).blur(1.2).png().toBuffer();
      const rightStrip = await sharp(frame).extract({ left: width - stripWidth, top: 0, width: stripWidth, height: job.height })
        .flop().resize(right, job.height, { fit: "fill" }).blur(1.2).png().toBuffer();
      prepared.extend({
        left, right, top: 0, bottom: 0, background: "#080a0e",
      }).composite([
        { input: leftStrip, left: 0, top: 0 },
        { input: rightStrip, left: left + width, top: 0 },
      ]);
    } else {
      prepared.resize(canvasWidth, canvasHeight, { fit: "contain", background: "#080a0e" });
    }
    await prepared.webp({ quality: 90 }).toFile(path.join(output, job.id, `${frameName}.webp`));
  }
}
console.log(`Preparadas ${jobs.length} ilustraciones generadas, con dos posiciones cada una.`);
