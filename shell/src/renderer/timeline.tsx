import React, { useRef, useState } from 'react';
import type { KeptClip, ZoomCue } from '../shared/review-draft';
import {
  fractionAtTime,
  keptBounds,
  removedRanges,
  selectionCut,
  timeAtFraction,
  type Cut,
} from '../shared/timeline';

type Drag =
  | { kind: 'start' | 'end'; ms: number }
  | { kind: 'select'; anchorMs: number; ms: number; moved: boolean };

const percent = (fraction: number) => `${(fraction * 100).toFixed(3)}%`;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/**
 * The edit timeline: waveform, kept and removed parts, zoom cues and the playhead, in source
 * time. Click to move the playhead, drag across to select a part to delete, and drag the two
 * handles to trim the start and end.
 */
export function Timeline({
  durationMs,
  clips,
  cues,
  currentMs,
  peaks,
  disabled,
  onSeek,
  onTrim,
  onCut,
}: {
  durationMs: number;
  clips: KeptClip[];
  cues: ZoomCue[];
  currentMs: number;
  peaks: number[];
  disabled?: boolean;
  onSeek: (ms: number) => void;
  onTrim: (startMs: number, endMs: number) => void;
  onCut: (cut: Cut) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [selection, setSelection] = useState<Cut | null>(null);
  const bounds = keptBounds(clips, durationMs);
  const startMs = drag?.kind === 'start' ? drag.ms : bounds.startMs;
  const endMs = drag?.kind === 'end' ? drag.ms : bounds.endMs;
  const shownSelection =
    drag?.kind === 'select' && drag.moved
      ? selectionCut(drag.anchorMs, drag.ms, durationMs)
      : selection;
  const msAt = (clientX: number) => {
    const rect = track.current!.getBoundingClientRect();
    return timeAtFraction((clientX - rect.left) / rect.width, durationMs);
  };
  const begin = (event: React.PointerEvent, next: Drag) => {
    if (disabled || durationMs <= 0) return;
    event.preventDefault();
    event.stopPropagation();
    try {
      track.current?.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is already gone cannot be captured; the drag still works inside the track.
    }
    setDrag(next);
  };
  const move = (event: React.PointerEvent) => {
    if (!drag) return;
    const ms = msAt(event.clientX);
    if (drag.kind === 'select')
      setDrag({
        ...drag,
        ms,
        moved: drag.moved || selectionCut(drag.anchorMs, ms, durationMs) !== null,
      });
    else if (drag.kind === 'start') setDrag({ ...drag, ms: Math.min(ms, endMs - 100) });
    else setDrag({ ...drag, ms: Math.max(ms, startMs + 100) });
  };
  const end = () => {
    if (!drag) return;
    setDrag(null);
    if (drag.kind !== 'select') {
      if (startMs !== bounds.startMs || endMs !== bounds.endMs) onTrim(startMs, endMs);
      return;
    }
    if (drag.moved) setSelection(selectionCut(drag.anchorMs, drag.ms, durationMs));
    else {
      setSelection(null);
      onSeek(drag.anchorMs);
    }
  };
  const remove = () => {
    if (!selection) return;
    onCut(selection);
    setSelection(null);
  };
  return (
    <section className={'timeline' + (disabled ? ' disabled' : '')} aria-label="Edit timeline">
      <div
        ref={track}
        className="timeline-track"
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label="Playhead"
        aria-valuemin={0}
        aria-valuemax={Math.round(durationMs / 1000)}
        aria-valuenow={Math.round(currentMs / 1000)}
        aria-valuetext={seconds(currentMs)}
        onPointerDown={(event) => {
          const ms = msAt(event.clientX);
          begin(event, { kind: 'select', anchorMs: ms, ms, moved: false });
        }}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={() => setDrag(null)}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            const step = event.shiftKey ? 5000 : 1000;
            onSeek(
              Math.min(
                durationMs,
                Math.max(0, currentMs + (event.key === 'ArrowLeft' ? -step : step)),
              ),
            );
          }
          if ((event.key === 'Delete' || event.key === 'Backspace') && selection) {
            event.preventDefault();
            remove();
          }
          if (event.key === 'Escape') setSelection(null);
        }}
      >
        <div className="timeline-wave" aria-hidden="true">
          {peaks.map((peak, index) => (
            <i key={index} style={{ height: percent(Math.max(0.04, peak)) }} />
          ))}
        </div>
        {removedRanges(clips, durationMs).map((range) => (
          <div
            key={range.startMs}
            className="timeline-removed"
            title={`Removed ${seconds(range.startMs)}–${seconds(range.endMs)}`}
            style={{
              left: percent(fractionAtTime(range.startMs, durationMs)),
              width: percent(fractionAtTime(range.endMs - range.startMs, durationMs)),
            }}
          />
        ))}
        {cues.map((cue) => (
          <div
            key={cue.id}
            className="timeline-zoom"
            title={`Zoom ${cue.scale.toFixed(1)}× · ${seconds(cue.sourceStartMs)}–${seconds(cue.sourceEndMs)}`}
            style={{
              left: percent(fractionAtTime(cue.sourceStartMs, durationMs)),
              width: percent(fractionAtTime(cue.sourceEndMs - cue.sourceStartMs, durationMs)),
            }}
          />
        ))}
        {shownSelection && (
          <div
            className="timeline-selection"
            style={{
              left: percent(fractionAtTime(shownSelection.sourceStartMs, durationMs)),
              width: percent(
                fractionAtTime(
                  shownSelection.sourceEndMs - shownSelection.sourceStartMs,
                  durationMs,
                ),
              ),
            }}
          />
        )}
        <div
          className="timeline-playhead"
          style={{ left: percent(fractionAtTime(currentMs, durationMs)) }}
        />
        <button
          className="timeline-handle start"
          aria-label={`Trim start, ${seconds(startMs)}`}
          title="Drag to trim the start"
          disabled={disabled}
          style={{ left: percent(fractionAtTime(startMs, durationMs)) }}
          onPointerDown={(event) => begin(event, { kind: 'start', ms: startMs })}
        />
        <button
          className="timeline-handle end"
          aria-label={`Trim end, ${seconds(endMs)}`}
          title="Drag to trim the end"
          disabled={disabled}
          style={{ left: percent(fractionAtTime(endMs, durationMs)) }}
          onPointerDown={(event) => begin(event, { kind: 'end', ms: endMs })}
        />
      </div>
      <div className="timeline-footer">
        {disabled ? (
          <span className="fine-print">Switch to original tracks to edit the timeline.</span>
        ) : selection ? (
          <>
            <span className="fine-print">
              Selected {seconds(selection.sourceStartMs)}–{seconds(selection.sourceEndMs)}
            </span>
            <button className="secondary small" onClick={remove}>
              Delete selection
            </button>
            <button className="text-button" onClick={() => setSelection(null)}>
              Clear
            </button>
          </>
        ) : (
          <span className="fine-print">
            Click to move the playhead. Drag across to select a part to delete. Drag the handles to
            trim.
          </span>
        )}
      </div>
    </section>
  );
}
