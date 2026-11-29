const CLOSE_EVENT = "game-feature-close";

export function requestFeatureClose(close: () => void) {
  const event = new CustomEvent(CLOSE_EVENT, { cancelable: true, detail: close });
  if (window.dispatchEvent(event)) close();
}

// A seated game may delay closing until its authoritative leave succeeds.
export function guardFeatureClose(leave: () => Promise<boolean>) {
  let busy = false;
  let alive = true;
  const listener = (event: Event) => {
    event.preventDefault();
    if (busy) return;
    busy = true;
    const close = (event as CustomEvent<() => void>).detail;
    void leave().then(ok => { if (ok && alive) close(); }).catch(() => {
      // Keep the window open on a connection failure so the player can retry.
    }).finally(() => { busy = false; });
  };
  window.addEventListener(CLOSE_EVENT, listener);
  return () => { alive = false; window.removeEventListener(CLOSE_EVENT, listener); };
}