import { readFileSync } from "node:fs";
import { join } from "node:path";

const batches = [
  { file: "0070_home_equipment_exercises.sql", count: 7 },
  { file: "0071_more_home_equipment_exercises.sql", count: 6 },
];

function strings(json: string, name: string) {
  const parsed: unknown = JSON.parse(json);
  if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
    throw new Error(`Metadatos no válidos para ${name}`);
  }
  return parsed.filter((item): item is string => typeof item === "string");
}

export const homeEquipmentExerciseFixtures = batches.flatMap(({ file, count }) => {
  const sql = readFileSync(join("supabase", "migrations", file), "utf8");
  const rows = [...sql.matchAll(/\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'strength'\s*,\s*'([^']+)'\s*,\s*'(\[[^']*\])'\s*,\s*'(\[[^']*\])'\s*,\s*'(\[[^']*\])'\s*,\s*'([^']+)'\s*,\s*true\s*,\s*'atempo-home-equipment'\s*\)/g)];
  if (rows.length !== count) throw new Error(`No se han podido leer las ${count} fichas de ${file}.`);
  return rows.map(([, name, description, difficulty, equipment, restrictions, muscles, primary], index) => ({
    id: `${file}-${index}`,
    name,
    description,
    primary_muscle: primary,
    muscle_groups: strings(muscles, name),
    difficulty,
    equipment_required: strings(equipment, name),
    restrictions: strings(restrictions, name),
    media_source: "atempo-home-equipment",
    is_momentum_approved: true,
  }));
});

if (new Set(homeEquipmentExerciseFixtures.map((entry) => entry.name)).size !== homeEquipmentExerciseFixtures.length) {
  throw new Error("Las migraciones domésticas contienen nombres duplicados.");
}
