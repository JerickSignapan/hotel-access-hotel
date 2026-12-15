/**
 * Plain-language wording from the local Ollama model.
 *
 * The rule-based engine decides WHAT is a finding; the model only rewrites the
 * facts into readable explanations and the executive summary. If Ollama is
 * off, the engine's template text stays in place. No "server-only" import so
 * `npm run audit:run` can use it.
 */
import { aiExplainLevels, defaultSettings, type AppSettings } from "@/lib/settings";
import type { AnomalyDoc, AuditRunDoc, collectionsOf } from "./mongo";

type Collections = ReturnType<typeof collectionsOf>;

const OLLAMA_URL = () => (process.env.OLLAMA_URL || "http://127.0.0.1:11434").replace(/\/$/, "");
export const OLLAMA_MODEL = () => process.env.OLLAMA_MODEL || "qwen2.5:7b";

export class AiUnavailable extends Error {}

async function chat(system: string, user: string, maxTokens: number): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${OLLAMA_URL()}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // The first call loads the model into memory, which can take ~1 minute.
      signal: AbortSignal.timeout(180_000),
      body: JSON.stringify({
        model: OLLAMA_MODEL(),
        stream: false,
        keep_alive: "10m",
        options: { temperature: 0.2, num_predict: maxTokens },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
  } catch (err) {
    throw new AiUnavailable(
      err instanceof Error && err.name === "TimeoutError"
        ? "The AI model took too long to answer."
        : "Couldn't reach Ollama. Make sure the Ollama app is running."
    );
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new AiUnavailable(
      res.status === 404 ? `The AI model "${OLLAMA_MODEL()}" isn't installed (run: ollama pull ${OLLAMA_MODEL()}).` : `Ollama error ${res.status}: ${detail.slice(0, 160)}`
    );
  }
  const body = (await res.json()) as { message?: { content?: string } };
  return clean(body.message?.content ?? "");
}

/** Strip markdown and quotes the model sometimes adds. */
function clean(text: string) {
  return text
    .replace(/\*\*|__|`/g, "")
    .replace(/^#+\s*/gm, "")
    .replace(/^["“]|["”]$/g, "")
    .replace(/\s*\n+\s*/g, " ")
    .trim();
}

const SYSTEM = `You write short findings for a hotel security audit report read by the hotel's managers.
Rules:
- Use ONLY the facts given. Never invent names, times, numbers, card IDs or causes.
- Plain, neutral English. Do not accuse anyone; say what should be verified.
- No headings, bullet points, markdown or quotation marks.`;

/** Numbers in a text ("1,196" → "1196", "12:39" → "12", "39"). */
export function numbersIn(text: string) {
  return new Set((text.replace(/(\d),(\d{3})/g, "$1$2").match(/\d+(?:\.\d+)?/g) ?? []).map((n) => String(Number(n))));
}

/** A 7B model sometimes invents counts — accept only text whose numbers all appear in the facts. */
export function grounded(text: string, facts: string) {
  const allowed = numbersIn(facts);
  const bad = [...numbersIn(text)].filter((n) => !allowed.has(n));
  return bad.length === 0;
}

/** Ask up to twice; null when the model's answer isn't usable. */
async function groundedChat(prompt: string, facts: string, maxTokens: number, minLength: number) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await chat(SYSTEM, prompt, maxTokens);
    if (text.length >= minLength && grounded(text, facts)) return text;
  }
  return null;
}

/** AI wording for one finding, or null to keep the rule-based text. */
export async function explainFinding(a: AnomalyDoc): Promise<string | null> {
  const ruleText = a.ruleExplanation ?? a.explanation;
  const facts = {
    finding: a.category,
    risk: a.risk,
    room: a.room,
    floor: a.floor,
    cardType: a.cardType,
    holder: a.holder,
    firstAccess: a.accessAt,
    year: a.accessAtIso?.slice(0, 4),
    doorEvents: a.evidenceCount,
    reservationStatus: a.reservationStatus,
    guest: a.guest,
    relatedCheckout: a.relatedCheckout,
    ruleDetail: ruleText,
  };
  const json = JSON.stringify(facts, null, 1);
  return groundedChat(
    `Explain this finding in 2–3 sentences: what happened, why it is unusual, and what should be verified. Do not add any number that is not in the facts.\n\nFacts (JSON):\n${json}`,
    json,
    220,
    40
  );
}

/**
 * AI rewrite of the rule-based executive summary, or null to keep it.
 * The engine's summary has the correct numbers; the model only rewords it.
 */
export async function writeSummary(run: AuditRunDoc, findings: AnomalyDoc[]): Promise<string | null> {
  const base = run.metrics?.summary.ruleText ?? run.metrics?.summary.text ?? "";
  if (!base) return null;
  const high = findings.filter((f) => f.risk === "high").slice(0, 5);
  const context = high.length
    ? `\n\nHigh-risk findings to mention (JSON):\n${JSON.stringify(high.map((f) => ({ room: f.room, finding: f.category, firstAccess: f.accessAt })), null, 1)}`
    : "";
  const facts = `${base} ${run._id} ${context}`;
  return groundedChat(
    `Rewrite this executive summary of audit ${run._id} for the hotel's managers in 4–5 clear sentences. Keep every number exactly as written and do not add new numbers. Mention which rooms to check first and keep any warning about data coverage. A "finding" groups several door events — never call door events findings.\n\nSummary to rewrite:\n${base}${context}`,
    facts,
    320,
    60
  );
}

async function loadSettings(c: Collections): Promise<AppSettings> {
  const doc = await c.settings.findOne({ _id: "hotel" });
  if (!doc) return defaultSettings;
  const { _id, updatedAt, updatedBy, ...rest } = doc;
  return { ...defaultSettings, ...rest };
}

/**
 * Rewrite the audit's explanations and summary with the AI model.
 * Progress is stored on the audit run (ai.status / done / total) so pages can show it.
 */
export async function enrichAudit(c: Collections, auditId: string, opts: { summaryOnly?: boolean } = {}) {
  const settings = await loadSettings(c);
  const doFindings = settings.ai.explanations && !opts.summaryOnly;
  const doSummary = settings.ai.executiveSummary;
  if (!doFindings && !doSummary) return { ok: true as const, explained: 0 };

  const findings = await c.anomalies.find({ auditId }, { sort: { seq: 1 } }).toArray();
  // Only the chosen risk levels get AI wording (default: high only) — the rest keep the rule-based text.
  const levels = aiExplainLevels(settings.ai.explainRisk);
  const todo = doFindings ? findings.filter((f) => !f.aiExplained && levels.includes(f.risk)) : [];
  const total = todo.length + (doSummary ? 1 : 0);
  await c.auditRuns.updateOne(
    { _id: auditId },
    { $set: { ai: { status: "running", done: 0, total, model: OLLAMA_MODEL() } } }
  );

  let done = 0;
  try {
    let kept = 0;
    for (const f of todo) {
      const explanation = await explainFinding(f);
      if (explanation) {
        // Keep the rule text for reference; the page shows the AI wording.
        await c.anomalies.updateOne(
          { _id: f._id },
          { $set: { explanation, ruleExplanation: f.ruleExplanation ?? f.explanation, aiExplained: true } }
        );
      } else {
        kept++; // AI answer failed the number check — rule-based text stays.
      }
      done++;
      await c.auditRuns.updateOne({ _id: auditId }, { $set: { "ai.done": done } });
    }
    if (doSummary) {
      const run = await c.auditRuns.findOne({ _id: auditId });
      if (run?.metrics) {
        const text = await writeSummary(run, findings);
        if (text) {
          await c.auditRuns.updateOne(
            { _id: auditId },
            {
              $set: {
                "metrics.summary.text": text,
                "metrics.summary.ruleText": run.metrics.summary.ruleText ?? run.metrics.summary.text,
                "metrics.summary.confidence": `Rule-based findings · AI wording (${OLLAMA_MODEL()})`,
              },
            }
          );
        } else {
          kept++;
        }
      }
      done++;
    }
    await c.auditRuns.updateOne({ _id: auditId }, { $set: { "ai.status": "done", "ai.done": done, "ai.kept": kept } });
    return { ok: true as const, explained: todo.length - kept, kept };
  } catch (err) {
    const error = err instanceof AiUnavailable ? err.message : "The AI step stopped unexpectedly.";
    if (!(err instanceof AiUnavailable)) console.error("[ai] enrich failed", err);
    await c.auditRuns.updateOne({ _id: auditId }, { $set: { "ai.status": "failed", "ai.done": done, "ai.error": error } });
    return { ok: false as const, error };
  }
}
