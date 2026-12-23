import React, { useEffect, useState } from 'react';
import type { EngineEvent } from '../shared/contracts';
import type { RushesCloudState } from '../shared/rushes-cloud';

export interface RushesCloudBridge {
  rushesCloud(action: 'available' | 'start' | 'cancel'): Promise<unknown>;
  saveCloudSettings(settings: { provider: 'none' }): Promise<void>;
  confirm(message: string): Promise<boolean>;
  onEvent(listener: (event: EngineEvent) => void): () => void;
}

/**
 * Rushes Cloud sign-in, shown above the self-host options. Signing in opens the
 * browser; the token stays in the main process.
 */
export function RushesCloudSignIn({
  api,
  signedInAs,
  run,
}: {
  api: RushesCloudBridge;
  signedInAs?: string;
  run: (action: () => Promise<void>) => unknown;
}) {
  const [available, setAvailable] = useState<boolean | null>(null);
  const [state, setState] = useState<RushesCloudState>({ state: 'idle' });

  useEffect(() => {
    let live = true;
    void api
      .rushesCloud('available')
      .then((value) => live && setAvailable(value === true))
      .catch(() => live && setAvailable(false));
    const off = api.onEvent((event) => {
      if (event.event !== 'rushes-cloud') return;
      const { event: _event, ...next } = event;
      setState(next as RushesCloudState);
    });
    return () => {
      live = false;
      off();
    };
  }, [api]);

  if (signedInAs)
    return (
      <div className="rushes-cloud">
        <h3>Rushes Cloud</h3>
        <p className="muted">
          Signed in as <strong>{signedInAs}</strong>. Share links are hosted by Rushes Cloud.
        </p>
        <button
          className="secondary"
          onClick={() =>
            run(async () => {
              if (
                await api.confirm(
                  'Sign out of Rushes Cloud on this Mac? Existing links keep working.',
                )
              )
                await api.saveCloudSettings({ provider: 'none' });
            })
          }
        >
          Sign out
        </button>
      </div>
    );

  return (
    <div className="rushes-cloud">
      <h3>Rushes Cloud</h3>
      <p className="muted">
        Hosted share links with a Rushes Cloud plan. You sign in with Google in your browser.
      </p>
      {state.state === 'waiting' ? (
        <div className="rushes-cloud-code" role="status" aria-live="polite">
          <p>Finish signing in in your browser. Check that it shows this code:</p>
          <code>{state.userCode}</code>
          <div className="edit-tools">
            <button className="text-button" onClick={() => void api.rushesCloud('start')}>
              Start again
            </button>
            <button className="secondary" onClick={() => void api.rushesCloud('cancel')}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          className="primary"
          disabled={available !== true || state.state === 'checking'}
          onClick={() => void api.rushesCloud('start')}
        >
          {state.state === 'checking' ? 'Connecting…' : 'Sign in to Rushes Cloud'}
        </button>
      )}
      {available === false && state.state === 'idle' && (
        <p className="fine-print">Rushes Cloud isn't open for desktop sign-in yet.</p>
      )}
      {state.state === 'failed' && (
        <p className="alert" role="alert">
          {state.message}
        </p>
      )}
      {state.state === 'connected' && (
        <p className="fine-print" role="status">
          Signed in as {state.email}.
        </p>
      )}
    </div>
  );
}
