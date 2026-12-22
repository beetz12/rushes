import { describe, expect, it } from 'vitest';
import { jobKindLabel, jobStatusLabel, needsSpeechModel, visibleJobs } from './job-status';

describe('post-Stop job status on the recording page', () => {
  it('names jobs and states in plain words', () => {
    expect(jobKindLabel('transcribe')).toBe('Transcript');
    expect(jobKindLabel('metadata')).toBe('Title, summary and chapters');
    expect(jobStatusLabel('running')).toBe('Working…');
    expect(jobStatusLabel('failed')).toBe('Needs attention');
  });
  it('hides finished and cancelled jobs', () => {
    const jobs = ['queued', 'running', 'done', 'failed', 'cancelled'].map((status, i) => ({
      id: String(i),
      kind: 'transcribe',
      status,
    }));
    expect(visibleJobs(jobs).map((job) => job.status)).toEqual(['queued', 'running', 'failed']);
  });
  it('shows share-page and track-check jobs only when they fail', () => {
    const jobs = ['enrich', 'verify'].flatMap((kind) =>
      ['queued', 'running', 'failed'].map((status) => ({ id: kind + status, kind, status })),
    );
    expect(visibleJobs(jobs).map((job) => job.id)).toEqual(['enrichfailed', 'verifyfailed']);
  });
  it('offers the speech model download only for a failed transcript that needs it', () => {
    const error = { code: 'speech-assets-required', requiresAction: 'download-speech-model' };
    expect(needsSpeechModel({ id: '1', kind: 'transcribe', status: 'failed', error })).toBe(true);
    expect(needsSpeechModel({ id: '1', kind: 'transcribe', status: 'queued', error })).toBe(false);
    expect(
      needsSpeechModel({ id: '1', kind: 'transcribe', status: 'failed', error: 'other' }),
    ).toBe(false);
  });
});
