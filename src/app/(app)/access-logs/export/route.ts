import { accessLogCsvHeader, accessLogCsvRow } from "@/lib/access-log-query";
import { exportAccessEvents, parseAccessLogParams } from "@/server/access-log-search";
import { getSessionUser } from "@/server/auth";
import { getCurrentAudit } from "@/server/repo";

/** CSV of the Access Logs with the page's filters, streamed from MongoDB. */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return new Response("Sign in first.", { status: 401 });
  const current = await getCurrentAudit();
  if (!current) return new Response("No audit yet.", { status: 404 });

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const { filters, sort } = parseAccessLogParams(params);
  const cursor = await exportAccessEvents(current.run.id, filters, sort);
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // BOM so Excel reads the file as UTF-8.
      controller.enqueue(encoder.encode(`\uFEFF${accessLogCsvHeader()}\r\n`));
      let batch: string[] = [];
      for await (const row of cursor) {
        batch.push(accessLogCsvRow(row));
        if (batch.length === 1000) {
          controller.enqueue(encoder.encode(batch.join("\r\n") + "\r\n"));
          batch = [];
        }
      }
      if (batch.length) controller.enqueue(encoder.encode(batch.join("\r\n") + "\r\n"));
      controller.close();
    },
    async cancel() {
      await cursor.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="access-logs-${current.run.id}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
