/**
 * Run (or re-run) the detection engine for submitted audits.
 *   npm run audit:run                 → every audit still "Awaiting analysis"
 *   npm run audit:run -- AUD-2026-032 → that audit (re-runs a completed one; review status resets)
 *   add --no-ai to skip the Ollama wording step
 *   npm run audit:run -- AUD-2026-033 --ai-only → only (re)write AI wording; findings and reviews are kept
 */
import { enrichAudit } from "@/server/ai";
import { analyseAudit } from "@/server/analysis";
import { collectionsOf, connect, disconnect } from "@/server/mongo";

async function main() {
  const c = collectionsOf(await connect());
  const ids = process.argv.slice(2).filter((a) => !a.startsWith("-"));
  const targets = ids.length
    ? ids
    : (await c.auditRuns.find({ status: "Awaiting analysis" }, { projection: { _id: 1 } }).toArray()).map((d) => d._id);

  if (!targets.length) {
    console.log("No audits are awaiting analysis.");
    return;
  }
  for (const id of targets) {
    const hasRows = await c.accessEvents.countDocuments({ auditId: id }, { limit: 1 });
    if (!hasRows) {
      console.log(`${id}: skipped — no imported door events`);
      continue;
    }
    if (process.argv.includes("--ai-only")) {
      const ai = await enrichAudit(c, id);
      console.log(ai.ok ? `${id}: AI wording done — ${ai.explained} rewritten, ${ai.kept ?? 0} kept as rule text` : `${id}: AI skipped — ${ai.error}`);
      continue;
    }
    const r = await analyseAudit(c, id);
    console.log(r.ok ? `${id}: completed — ${r.anomalies} finding(s)` : `${id}: failed — ${r.error}`);
    if (r.ok && !process.argv.includes("--no-ai")) {
      console.log(`${id}: writing AI explanations…`);
      const ai = await enrichAudit(c, id);
      console.log(ai.ok ? `${id}: AI wording done — ${ai.explained} rewritten, ${ai.kept ?? 0} kept as rule text` : `${id}: AI skipped — ${ai.error}`);
    }
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(disconnect);
