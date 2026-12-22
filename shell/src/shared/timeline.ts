import type { KeptClip, ZoomCue } from './review-draft';

/** A cut sent to `edit.cut`: a source-time range to drop from the edit. */
export type Cut = { sourceStartMs: number; sourceEndMs: number; reason: string; wordIds: [] };

/** The shortest range the timeline treats as a deliberate drag rather than a click. */
export const MIN_SELECTION_MS = 100;
/** How long a zoom added by clicking the video lasts, unless its clip ends sooner. */
export const CLICK_ZOOM_MS = 2000;
export const CLICK_ZOOM_SCALE = 1.6;
/** Shorter gaps than this (under one frame at 50 fps) are rounding, not cuts. */
export const MIN_REMOVED_MS = 20;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Source time for a position along the timeline, from 0 (left edge) to 1 (right edge). */
export function timeAtFraction(fraction: number, durationMs: number) {
  return Math.round(clamp(fraction, 0, 1) * Math.max(0, durationMs));
}
export function fractionAtTime(ms: number, durationMs: number) {
  return durationMs > 0 ? clamp(ms / durationMs, 0, 1) : 0;
}

/** The first kept start and the last kept end: where the trim handles sit. */
export function keptBounds(clips: KeptClip[], durationMs: number) {
  if (!clips.length) return { startMs: 0, endMs: durationMs };
  return {
    startMs: Math.min(...clips.map((clip) => clip.sourceStartMs)),
    endMs: Math.max(...clips.map((clip) => clip.sourceEndMs)),
  };
}

/** Cuts that keep only `startMs`..`endMs` of the source. */
export function trimCuts(startMs: number, endMs: number, durationMs: number): Cut[] {
  const start = clamp(Math.round(startMs), 0, durationMs);
  const end = clamp(Math.round(endMs), start, durationMs);
  return [
    { sourceStartMs: 0, sourceEndMs: start, reason: 'trim', wordIds: [] as [] },
    { sourceStartMs: end, sourceEndMs: durationMs, reason: 'trim', wordIds: [] as [] },
  ].filter((cut) => cut.sourceEndMs > cut.sourceStartMs);
}

/** A drag across the timeline, in either direction, as one cut; null when it is too short. */
export function selectionCut(aMs: number, bMs: number, durationMs: number): Cut | null {
  const start = clamp(Math.round(Math.min(aMs, bMs)), 0, durationMs);
  const end = clamp(Math.round(Math.max(aMs, bMs)), 0, durationMs);
  if (end - start < MIN_SELECTION_MS) return null;
  return { sourceStartMs: start, sourceEndMs: end, reason: 'manual', wordIds: [] };
}

/** Ranges of the source that the edit drops, for shading on the timeline. */
export function removedRanges(clips: KeptClip[], durationMs: number) {
  const kept = [...clips].sort((a, b) => a.sourceStartMs - b.sourceStartMs);
  const ranges: { startMs: number; endMs: number }[] = [];
  let cursor = 0;
  for (const clip of kept) {
    if (clip.sourceStartMs > cursor) ranges.push({ startMs: cursor, endMs: clip.sourceStartMs });
    cursor = Math.max(cursor, clip.sourceEndMs);
  }
  if (cursor < durationMs) ranges.push({ startMs: cursor, endMs: durationMs });
  // Rounding leaves sub-frame slivers at the ends; they are not real cuts.
  return ranges.filter((range) => range.endMs - range.startMs >= MIN_REMOVED_MS);
}

export function clipAt(clips: KeptClip[], ms: number) {
  return clips.find((clip) => clip.sourceStartMs <= ms && clip.sourceEndMs > ms);
}

/** A zoom starting at the playhead, centred where the user clicked the video. */
export function clickZoomCue(
  clips: KeptClip[],
  atMs: number,
  focus: [number, number],
  id: string,
): ZoomCue {
  const clip = clipAt(clips, atMs);
  if (!clip)
    throw Object.assign(new Error('Move the playhead into a kept part of the video to zoom.'), {
      code: 'invalid-zoom-cue',
    });
  const start = Math.round(atMs);
  return {
    id,
    clipId: clip.id,
    sourceStartMs: start,
    sourceEndMs: Math.min(clip.sourceEndMs, start + CLICK_ZOOM_MS),
    scale: CLICK_ZOOM_SCALE,
    focus: [clamp(focus[0], 0, 1), clamp(focus[1], 0, 1)],
    origin: 'manual',
  };
}

/** Loudest absolute sample in each of `buckets` equal slices, scaled so the peak is 1. */
export function waveformPeaks(samples: ArrayLike<number>, buckets: number): number[] {
  if (!samples.length || buckets < 1) return [];
  const size = samples.length / buckets;
  const peaks: number[] = [];
  for (let bucket = 0; bucket < buckets; bucket++) {
    let peak = 0;
    const end = Math.min(samples.length, Math.floor((bucket + 1) * size));
    for (let index = Math.floor(bucket * size); index < end; index++)
      peak = Math.max(peak, Math.abs(samples[index]));
    peaks.push(peak);
  }
  const loudest = Math.max(...peaks);
  return loudest > 0 ? peaks.map((peak) => peak / loudest) : peaks;
}
