import type { ReportJob } from '../services/selfdecode';

/** What the job is producing (from `desired_status`). */
export function reportOutputTypeLabel(desiredStatus?: string): string {
  switch (desiredStatus) {
    case 'pdf_generated':
      return 'PDF report';
    case 'report_generated':
      return 'Health report (analysis)';
    default:
      return desiredStatus?.replace(/_/g, ' ') || '—';
  }
}

export function shortUuid(id: string | undefined, keep = 8): string {
  if (!id) return '—';
  if (id.length <= keep + 4) return id;
  return `${id.slice(0, keep)}…`;
}

/** User-facing line for what they can download or what’s in progress. */
export function deliverableSummary(job: ReportJob): string {
  if (job.handling_failed) {
    return 'Failed';
  }
  if (job.pdf_url) {
    return 'PDF available';
  }
  if (job.status === 'report_generated') {
    return 'Report data ready';
  }
  if (job.status === 'pdf_generated') {
    return 'PDF stage complete';
  }
  if (
    job.status === 'waiting_pdf' ||
    job.status === 'waiting_report_gen'
  ) {
    return 'Processing…';
  }
  return job.status?.replace(/_/g, ' ') || '—';
}

export function canDownloadPdf(job: ReportJob): boolean {
  return typeof job.pdf_url === 'string' && job.pdf_url.length > 0;
}

/**
 * Short hint when the Download column has no PDF link (table cell).
 * PDF presigned URLs only exist for jobs that target PDF output and have finished that stage.
 */
export function pdfDownloadUnavailableHint(job: ReportJob): string {
  if (canDownloadPdf(job)) return '';
  if (job.handling_failed) return 'Failed';
  if (job.desired_status === 'report_generated') {
    return 'No PDF (analysis only)';
  }
  if (job.desired_status === 'pdf_generated') {
    if (job.status === 'pdf_generated' && !job.pdf_url) {
      return 'URL pending — refresh';
    }
    if (
      job.status === 'waiting_pdf' ||
      job.status === 'waiting_report_gen' ||
      job.status === 'report_generated'
    ) {
      return 'PDF pending';
    }
  }
  return '—';
}
