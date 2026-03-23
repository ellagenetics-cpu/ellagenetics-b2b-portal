import type { GenomeFile } from '../services/selfdecode';
import type { GenomeFileJobStatus } from '../types/database';

/** Matches dashboard filter values for profile genome column. */
export type ProfileGenomeFilterKey =
  | 'no_job'
  | 'waiting_file_processing'
  | 'file_processed'
  | 'failed_file_processing';

export function getPrimaryJobForProfile(
  profileId: string,
  jobs: GenomeFileJobStatus[],
): GenomeFileJobStatus | null {
  const list = jobs.filter((j) => j.profile_id === profileId);
  if (!list.length) return null;
  return [...list].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  )[0];
}

export function getPrimaryGenomeFileForProfile(
  profileId: string,
  files: GenomeFile[],
): GenomeFile | null {
  const forProfile = files.filter((f) => f.profile_id === profileId);
  if (!forProfile.length) return null;
  return [...forProfile].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  )[0];
}

function genomeFileStatusToFilterKey(status: GenomeFile['status']): ProfileGenomeFilterKey {
  if (status === 'COMPLETED') return 'file_processed';
  if (status === 'UPLOAD_ERROR' || status === 'ERROR') return 'failed_file_processing';
  return 'waiting_file_processing';
}

export interface ProfileGenomeRowModel {
  filterKey: ProfileGenomeFilterKey;
  badgeLabel: string;
  badgeClass: 'success' | 'warning' | 'danger' | 'muted';
  job: GenomeFileJobStatus | null;
  file: GenomeFile | null;
  /** True when download-by-profile should be allowed without a job row. */
  canDownloadProcessedGenome: boolean;
  /** SelfDecode rejects a new genome-file job when a file is already linked. */
  hasLinkedGenome: boolean;
}

/**
 * SelfDecode may omit genome-file-job rows after processing while `/genome-file/` still
 * lists the linked file — use both so the UI matches API behaviour.
 */
export function getProfileGenomeRowModel(
  profileId: string,
  jobs: GenomeFileJobStatus[],
  files: GenomeFile[],
): ProfileGenomeRowModel {
  const job = getPrimaryJobForProfile(profileId, jobs);
  const file = getPrimaryGenomeFileForProfile(profileId, files);

  if (job) {
    const success = job.status === 'file_processed';
    const waiting = job.status === 'waiting_file_processing';
    return {
      filterKey: job.status as ProfileGenomeFilterKey,
      badgeLabel: success ? 'Processed' : waiting ? 'Processing' : 'Failed',
      badgeClass: success ? 'success' : waiting ? 'warning' : 'danger',
      job,
      file,
      canDownloadProcessedGenome: success,
      hasLinkedGenome: true,
    };
  }

  if (file) {
    const fk = genomeFileStatusToFilterKey(file.status);
    return {
      filterKey: fk,
      badgeLabel:
        fk === 'file_processed' ? 'Processed' : fk === 'failed_file_processing' ? 'Failed' : 'Processing',
      badgeClass:
        fk === 'file_processed' ? 'success' : fk === 'failed_file_processing' ? 'danger' : 'warning',
      job: null,
      file,
      canDownloadProcessedGenome: file.status === 'COMPLETED',
      hasLinkedGenome: true,
    };
  }

  return {
    filterKey: 'no_job',
    badgeLabel: 'No genome file',
    badgeClass: 'muted',
    job: null,
    file: null,
    canDownloadProcessedGenome: false,
    hasLinkedGenome: false,
  };
}
