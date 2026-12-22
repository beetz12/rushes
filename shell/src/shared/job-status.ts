/** Plain words for post-Stop background jobs, shown on the recording page. */
export type JobView = {
  id: string;
  kind: string;
  status: string;
  error?: unknown;
};

const kindLabels: Record<string, string> = {
  transcribe: 'Transcript',
  metadata: 'Title, summary and chapters',
  enrich: 'Share page details',
  verify: 'Track check',
};
const statusLabels: Record<string, string> = {
  queued: 'Waiting',
  running: 'Working…',
  failed: 'Needs attention',
};

export function jobKindLabel(kind: string) {
  return kindLabels[kind] ?? kind;
}
export function jobStatusLabel(status: string) {
  return statusLabels[status] ?? status;
}
/**
 * Show what the user is waiting for or must act on. Finished and cancelled jobs are hidden;
 * share-page and track-check jobs appear only when they fail.
 */
export function visibleJobs<T extends JobView>(jobs: T[]): T[] {
  return jobs.filter((job) => {
    if (job.status === 'done' || job.status === 'cancelled') return false;
    if (job.kind === 'enrich' || job.kind === 'verify') return job.status === 'failed';
    return true;
  });
}
export function needsSpeechModel(job: JobView) {
  return (
    job.status === 'failed' &&
    typeof job.error === 'object' &&
    job.error !== null &&
    (job.error as { requiresAction?: unknown }).requiresAction === 'download-speech-model'
  );
}
