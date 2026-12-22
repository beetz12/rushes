import { describe, expect, it } from 'vitest';
import {
  CLICK_ZOOM_MS,
  clickZoomCue,
  fractionAtTime,
  keptBounds,
  removedRanges,
  selectionCut,
  timeAtFraction,
  trimCuts,
  waveformPeaks,
} from './timeline';

const clips = [
  { id: 'a', sourceStartMs: 1000, sourceEndMs: 4000 },
  { id: 'b', sourceStartMs: 6000, sourceEndMs: 9000 },
];

describe('visual timeline', () => {
  it('maps positions to source time and back, clamped to the recording', () => {
    expect(timeAtFraction(0.5, 10_000)).toBe(5000);
    expect(timeAtFraction(-1, 10_000)).toBe(0);
    expect(timeAtFraction(2, 10_000)).toBe(10_000);
    expect(fractionAtTime(2500, 10_000)).toBe(0.25);
    expect(fractionAtTime(5, 0)).toBe(0);
  });
  it('puts the trim handles at the first kept start and last kept end', () => {
    expect(keptBounds(clips, 10_000)).toEqual({ startMs: 1000, endMs: 9000 });
    expect(keptBounds([], 10_000)).toEqual({ startMs: 0, endMs: 10_000 });
  });
  it('turns dragged trim handles into cuts outside the kept range', () => {
    expect(trimCuts(1200, 8000, 10_000)).toEqual([
      { sourceStartMs: 0, sourceEndMs: 1200, reason: 'trim', wordIds: [] },
      { sourceStartMs: 8000, sourceEndMs: 10_000, reason: 'trim', wordIds: [] },
    ]);
    expect(trimCuts(0, 10_000, 10_000)).toEqual([]);
    expect(trimCuts(5000, 4000, 10_000)).toEqual([
      { sourceStartMs: 0, sourceEndMs: 5000, reason: 'trim', wordIds: [] },
      { sourceStartMs: 5000, sourceEndMs: 10_000, reason: 'trim', wordIds: [] },
    ]);
  });
  it('treats a drag in either direction as one cut and ignores a click', () => {
    expect(selectionCut(7000, 3000, 10_000)).toEqual({
      sourceStartMs: 3000,
      sourceEndMs: 7000,
      reason: 'manual',
      wordIds: [],
    });
    expect(selectionCut(3000, 3050, 10_000)).toBeNull();
    expect(selectionCut(-500, 20_000, 10_000)?.sourceEndMs).toBe(10_000);
  });
  it('shades the parts the edit removes', () => {
    expect(removedRanges(clips, 10_000)).toEqual([
      { startMs: 0, endMs: 1000 },
      { startMs: 4000, endMs: 6000 },
      { startMs: 9000, endMs: 10_000 },
    ]);
    expect(removedRanges([{ id: 'x', sourceStartMs: 0, sourceEndMs: 10_000 }], 10_000)).toEqual([]);
    expect(removedRanges([{ id: 'x', sourceStartMs: 0, sourceEndMs: 9995 }], 10_000.4)).toEqual([]);
  });
  it('adds a zoom at the playhead where the video was clicked, inside its clip', () => {
    expect(clickZoomCue(clips, 2000, [0.25, 0.75], 'z1')).toEqual({
      id: 'z1',
      clipId: 'a',
      sourceStartMs: 2000,
      sourceEndMs: 2000 + CLICK_ZOOM_MS,
      scale: 1.6,
      focus: [0.25, 0.75],
      origin: 'manual',
    });
    expect(clickZoomCue(clips, 8500, [2, -1], 'z2')).toMatchObject({
      clipId: 'b',
      sourceEndMs: 9000,
      focus: [1, 0],
    });
    expect(() => clickZoomCue(clips, 5000, [0.5, 0.5], 'z3')).toThrow('kept part');
  });
  it('reduces audio samples to normalized peaks', () => {
    expect(waveformPeaks([0, 0.5, -0.25, 0.1], 2)).toEqual([1, 0.5]);
    expect(waveformPeaks([0, 0, 0, 0], 2)).toEqual([0, 0]);
    expect(waveformPeaks([], 4)).toEqual([]);
  });
});
