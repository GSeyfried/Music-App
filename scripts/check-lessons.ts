// Validate guided lesson files: every step names a real exercise, generates in
// its key and hands, slugs are unique and the text fields are filled.
//   npx tsx scripts/check-lessons.ts [src/learn/fundamentals/lessons/moduleXX.ts …]
// With no arguments it checks the whole curriculum (lessons/index.ts).
import path from "node:path";
import { pathToFileURL } from "node:url";
import { DEFAULT_FUNDAMENTALS_CONFIG, generateFundamental, getFundamentalsDefinition } from "../src/learn/fundamentals";
import type { GuidedModule } from "../src/learn/fundamentals/lessons/types";

const files = process.argv.slice(2);
const modules: GuidedModule[] = [];
if (!files.length) modules.push(...(await import("../src/learn/fundamentals/lessons/index")).GUIDED);
for (const f of files) {
  const mod = await import(pathToFileURL(path.resolve(f)).href);
  for (const v of Object.values(mod)) if (Array.isArray(v)) modules.push(...(v as GuidedModule[]));
}
const problems: string[] = [];
const slugs = new Set<string>();
let steps = 0;
for (const m of modules) {
  if (!m.title || !m.intro || !m.trainings?.length) problems.push(`module ${m.number}: title, intro and trainings are required`);
  for (const t of m.trainings) {
    if (slugs.has(t.slug)) problems.push(`duplicate training slug ${t.slug}`);
    slugs.add(t.slug);
    if (!t.intro || !t.title || !t.steps.length) problems.push(`${t.slug}: title, intro and steps are required`);
    t.steps.forEach((s, i) => {
      steps++;
      const where = `${t.slug} step ${i + 1} (${s.id})`;
      const d = getFundamentalsDefinition(s.id);
      if (!d) return problems.push(`${where}: no such exercise`);
      if (!s.say?.trim()) problems.push(`${where}: say is empty`);
      try {
        const g = generateFundamental({ ...DEFAULT_FUNDAMENTALS_CONFIG, ...d.defaults, ...(s.config ?? {}), exerciseId: s.id, tonic: s.tonic ?? 0, scaleKind: s.scaleKind ?? d.defaults.scaleKind ?? "major", hands: s.hands ?? "right", seed: 1 });
        if (!g.song.notes.length) problems.push(`${where}: generates no notes`);
      } catch (e) {
        problems.push(`${where}: ${(e as Error).message}`);
      }
    });
  }
}
console.log(`${modules.length} modules, ${slugs.size} trainings, ${steps} steps`);
if (problems.length) {
  console.log(problems.join("\n"));
  process.exit(1);
}
console.log("lessons ok");
