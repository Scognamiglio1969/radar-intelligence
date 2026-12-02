import { getCurrentProject } from '@/lib/data';
import { getCurrentUser, isAdmin } from '@/lib/auth';
import { getT } from '@/lib/i18n';
import { PageHeader, EmptyState } from '@/components/ui';
import { PrintUpload } from '@/components/print-upload';
import { listPrintUploads } from '@/lib/print-upload';
import { MEDIA } from '@/lib/hu-media';

export const metadata = { title: 'Print press' };

export default async function PrintPage() {
  const t = await getT();
  const [user, project] = await Promise.all([getCurrentUser(), getCurrentProject()]);
  if (!project) return <EmptyState message={t('ui.noProject', 'No project configured.')} />;
  const canEdit = Boolean(user && (isAdmin(user) || project.ownerId === user.id));

  return (
    <>
      <PageHeader
        title={t('page.print.title', 'Print press (e-paper PDF)')}
        subtitle={t('page.print.subtitle', 'Upload the PDF edition of a newspaper or magazine: Radar reads its text, splits it into articles and keeps the ones that match this project, as "Print press" mentions.')}
        info={t('page.print.info', 'Works with PDFs that have a text layer — e-paper editions usually do. Scanned pages (images only) are counted and reported, not read. The PDF itself is not stored, only the text of the articles kept. Uploading the same file twice does not create duplicates. Sentiment and topics are added at the next collection run (or press "Refresh now").')}
      />
      {canEdit
        ? (
          <PrintUpload
            projectId={project.id}
            projectName={project.name}
            outlets={MEDIA.filter((m) => m.medium !== 'online').map((m) => m.name)}
            initial={await listPrintUploads(project.id)}
          />
        )
        : <EmptyState message={t('page.print.noRights', 'Only the project owner or an admin can upload to this project.')} />}
    </>
  );
}
