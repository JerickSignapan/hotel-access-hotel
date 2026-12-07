import { collectionsOf, connect } from "./server/mongo";

/**
 * The AI wording step runs in the background after an audit and can take over an
 * hour for a year of findings. If the server stopped part-way (PC restarted, window
 * closed), the audit would stay "AI is writing…" forever. This app is a single local
 * process, so any job still marked running at startup is dead: mark it interrupted so
 * the results page offers "Try again", which continues with the findings not yet done.
 */
export async function stopInterruptedAiJobs() {
  try {
    const { auditRuns } = collectionsOf(await connect());
    const res = await auditRuns.updateMany(
      { "ai.status": "running" },
      { $set: { "ai.status": "failed", "ai.error": "The server was restarted before the AI finished." } }
    );
    if (res.modifiedCount) console.log(`[ai] marked ${res.modifiedCount} interrupted AI job(s) as stopped`);
  } catch (err) {
    console.error("[ai] startup check failed", err);
  }
}
