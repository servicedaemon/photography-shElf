// Optimistic marking with debounced batch sync to the server.
// UI updates are applied synchronously. Network requests are coalesced
// into batch calls via a 150ms debounce window.

import { bus, EVENTS } from './events.js';

const DEBOUNCE_MS = 150;
let source = '';
let pending = new Map(); // filename -> status
let timer = null;
let inflight = Promise.resolve(); // the batch currently being POSTed

export function initMarkQueue() {
  bus.on(EVENTS.MODE_CHANGED, ({ newSource }) => {
    // Flush any pending on source change so marks aren't lost
    flush();
    source = newSource || '';
  });
}

export function enqueueMark(filename, status) {
  pending.set(filename, status);
  if (timer) clearTimeout(timer);
  timer = setTimeout(flush, DEBOUNCE_MS);
}

// Resolves once every mark queued so far is on the server, including a
// batch another caller already started (drag-to-folder relies on this).
//
// The batch and its source folder are captured NOW, synchronously: on a
// folder switch MODE_CHANGED calls flush() and then changes `source`, and
// these marks belong to the old folder. Batches go out one after another.
export function flush() {
  if (timer) clearTimeout(timer);
  timer = null;
  if (pending.size === 0 || !source) return inflight;
  const snapshot = pending;
  const forSource = source;
  pending = new Map();
  const send = () => sendBatch(snapshot, forSource);
  inflight = inflight.then(send, send);
  return inflight;
}

async function sendBatch(snapshot, source) {
  // Group by status for batch sending
  const groups = new Map();
  for (const [filename, status] of snapshot) {
    if (!groups.has(status)) groups.set(status, []);
    groups.get(status).push(filename);
  }

  try {
    for (const [status, filenames] of groups) {
      let res;
      if (filenames.length === 1) {
        res = await fetch('/api/mark', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: filenames[0], status, source }),
        });
      } else {
        res = await fetch('/api/mark-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filenames, status, source }),
        });
      }
      // fetch only throws on network errors, not on 4xx/5xx responses.
      // Treat any non-OK status as a sync failure too — we don't want the
      // UI optimistically showing "keep" when the server rejected the write.
      if (!res.ok) {
        throw new Error(`Mark sync failed: ${res.status}`);
      }
    }
  } catch {
    bus.emit(EVENTS.MARK_ROLLBACK, { filenames: Array.from(snapshot.keys()) });
  }
}
