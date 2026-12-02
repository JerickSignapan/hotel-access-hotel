import { AppHeader } from "@/components/layout/app-header";
import { PageBody } from "@/components/layout/app-shell";
import { UploadWorkspace } from "@/components/upload/upload-workspace";
import { can } from "@/lib/auth/roles";
import { requireUser } from "@/server/auth";
import { getDraftAudit } from "@/server/repo";

export default async function UploadPage() {
  const [user, draft] = await Promise.all([requireUser("/upload"), getDraftAudit()]);

  return (
    <>
      <AppHeader title="Upload & Analyze" breadcrumbs={[{ label: "Upload & Analyze" }]} />
      <PageBody>
        <UploadWorkspace
          draftId={draft?.id ?? null}
          initialReports={draft?.uploads ?? {}}
          canUpload={can(user.role, "audits:upload")}
        />
      </PageBody>
    </>
  );
}
