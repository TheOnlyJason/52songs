let api = null, bounds = {};
// Resolves late when nobody answers, up to a minute: show the page without it first.
export const claude = () => api ||= Promise.resolve(globalThis.window?.claude?.use?.('sample')).then(async s => { if (!s) return null; bounds = await s.limits?.().catch(() => ({})) || {}; return { ask: s, limits: bounds }; }).catch(() => null);

const GONE = new Set(['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed']);
const WORDS = { not_granted: 'This page may not ask Claude. You can allow it when you open the page again.', rate_limited: 'Claude takes no more questions for the moment: too many at once, or a usage limit is reached. Try again in a while.', session_expired: 'Please sign in to Claude again, then try once more.', refused: 'Claude did not want to answer that.', prompt_too_large: 'That was too much for one question.', empty_completion: 'Claude had no answer. Try saying it differently.' };
const words = e => e?.reason === 'usage_limit' ? 'Your Claude usage limit is reached for now. Everything else here goes on working.' : WORDS[e?.code];
export class AskError extends Error { constructor(e) { const code = e?.code || 'unknown'; super(words(e) || 'Claude did not answer properly. Try it again.'); this.code = code; this.gone = GONE.has(code); this.stopped = code === 'cancelled' || e?.name === 'AbortError'; this.detail = e?.message; this.text = code === 'refused' ? '' : e?.text || ''; } }

// Every call, and every round in which Claude uses a tool, counts towards the person's own Claude usage: ask seldom, only from a click, and never again by itself after a failure.
export async function ask(turns, { json = false, tools, onText, signal, tier } = {}) {
  const c = await claude(); if (!c) throw new AskError({ code: 'not_declared' }); if (signal?.aborted) throw new AskError({ code: 'cancelled' });
  const o = { cache: false }; if (signal) o.signal = signal; if (onText) o.onText = ({ text }) => onText(text); if (tools?.length && c.limits.tools) { o.tools = tools; delete o.cache; } if (tier && c.limits.modelTiers?.includes(tier)) o.modelTier = tier;
  try { if (json) return await c.ask.json(turns, o); const a = await c.ask(turns, o); return { text: a.text, cut: Boolean(a.truncated) }; } catch (e) { throw new AskError(e); }
}
