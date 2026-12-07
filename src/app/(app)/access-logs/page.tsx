import { Suspense } from "react";

import { AccessLogsView } from "@/components/access-logs/access-logs-view";
import { AppHeader } from "@/components/layout/app-header";
import { NoAuditYet, PageBody } from "@/components/layout/app-shell";
import { dateOptions } from "@/lib/date-filter";
import { accessLogFacets, PAGE_SIZE, parseAccessLogParams, searchAccessEvents } from "@/server/access-log-search";
import { getCurrentAudit } from "@/server/repo";

export default async function AccessLogsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [current, sp] = await Promise.all([getCurrentAudit(), searchParams]);
  const header = <AppHeader title="Access Logs" breadcrumbs={[{ label: "Access Logs" }]} />;
  if (!current) {
    return (
      <>
        {header}
        <PageBody>
          <NoAuditYet />
        </PageBody>
      </>
    );
  }

  const { filters, sort, page } = parseAccessLogParams(sp);
  const [result, facets] = await Promise.all([
    searchAccessEvents(current.run.id, filters, sort, page),
    accessLogFacets(current.run.id),
  ]);

  return (
    <>
      {header}
      <PageBody>
        <Suspense>
          <AccessLogsView
            rows={result.rows}
            filters={filters}
            sort={sort}
            page={result.page}
            pageCount={result.pageCount}
            matching={result.matching}
            total={result.total}
            pageSize={PAGE_SIZE}
            dateOptions={dateOptions(facets.days, { short: true, focus: current.period })}
            floors={facets.floors}
          />
        </Suspense>
      </PageBody>
    </>
  );
}
