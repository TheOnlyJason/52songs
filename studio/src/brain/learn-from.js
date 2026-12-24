import { LONGEST } from './guide.js';
import { bring } from '../arrive.js';

const SHORT = 15, stopped = () => new DOMException('stopped', 'AbortError');

/** A file -> its guide. Fails with an error whose message is 'unread', 'silent', 'short' or, stopped by the signal, an AbortError. */
export async function measureFile(file, { like = 0, on = () => {}, signal } = {}) {
  const bytes = await file.arrayBuffer().catch(() => { throw new Error('unread'); }), { decode } = await bring('split/run.js'), sound = await decode(bytes).catch(() => { throw new Error('unread'); }); if (signal?.aborted) throw stopped(); if (sound.seconds < SHORT) throw new Error('short');
  const most = LONGEST * 44100, left = sound.left.slice(0, most), right = sound.right.slice(0, most), worker = new Worker(new URL('./guide-worker.js', import.meta.url), { type: 'module' });
  try {
    return await new Promise((ok, no) => {
      signal?.addEventListener('abort', () => no(stopped()), { once: true }); worker.onerror = e => no(new Error(e.message || 'the worker did not start')); worker.onmessage = ({ data }) => { if (data.at !== undefined) on(data.at); else if (data.guide) ok(sound.cut ? { ...data.guide, cut: true } : data.guide); else no(new Error(data.bad)); };
      worker.postMessage({ left, right, like, name: file.name?.replace(/\.\w{1,5}$/, '') || 'Song' }, [left.buffer, right.buffer]);
    });
  } finally { worker.terminate(); }
}
