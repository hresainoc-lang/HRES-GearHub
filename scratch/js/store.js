// 本機資料：姓名、進度、積木草稿、老師的題組。全部只存在這個瀏覽器。
const KEY = 'practice.v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) ?? {}; } catch { return {}; } };
let data = { who: '', done: {}, tries: {}, drafts: {}, sets: [], ...read() };
export let saveFailed = false;
const write = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); saveFailed = false; } catch { saveFailed = true; } };
export const store = {
  get who() { return data.who; }, set who(v) { data.who = v.slice(0, 40); write(); },
  get sets() { return data.sets; },
  saveSet(s) { const i = data.sets.findIndex((x) => x.id === s.id); if (i < 0) data.sets.push(s); else data.sets[i] = s; write(); },
  removeSet(id) { data.sets = data.sets.filter((s) => s.id !== id); write(); },
  done: (id) => data.done[id], tries: (id) => data.tries[id] ?? 0,
  record(id, passed, total) {
    data.tries[id] = (data.tries[id] ?? 0) + 1;
    const old = data.done[id];
    if (!old || passed / total > old.passed / old.total) data.done[id] = { passed, total, at: new Date().toISOString() };
    write();
  },
  draft: (id) => data.drafts[id], saveDraft(id, s) { data.drafts[id] = s; write(); },
  // 換人使用：清掉個人資料，保留老師的題組
  reset() { data = { who: '', done: {}, tries: {}, drafts: {}, sets: data.sets }; write(); },
};

// ---- 題組檔與分享連結 ----
const s = (v, max) => String(v ?? '').slice(0, max);
export function cleanSet(o) {
  if (!o || !Array.isArray(o.problems)) throw new Error('這不是題組檔。');
  const id = /^c-[\w-]{1,40}$/.test(o.id) ? o.id : newId();
  const problems = o.problems.slice(0, 50).map((p, i) => ({
    id: `${id}.${i}`, title: s(p?.title, 60) || `第 ${i + 1} 題`, desc: s(p?.desc, 3000), hint: s(p?.hint, 500),
    cases: (Array.isArray(p?.cases) ? p.cases : []).slice(0, 30).map((c) => ({ in: s(c?.in, 5000), out: s(c?.out, 5000) })),
  }));
  if (!problems.length || problems.some((p) => !p.cases.length)) throw new Error('每一題至少要有一筆測資。');
  return { id, name: s(o.name, 60) || '未命名題組', problems };
}
export const newId = () => 'c-' + crypto.getRandomValues(new Uint32Array(2)).join('-');
const pipe = (bytes, stream) => new Blob([bytes]).stream().pipeThrough(stream);
export async function encodeSet(set) {
  const buf = new Uint8Array(await new Response(pipe(new TextEncoder().encode(JSON.stringify(set)), new CompressionStream('deflate-raw'))).arrayBuffer());
  let bin = ''; for (const b of buf) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export async function decodeSet(code) {
  const bytes = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const reader = pipe(bytes, new DecompressionStream('deflate-raw')).getReader();
  const dec = new TextDecoder(); let text = '', size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 3e6) throw new Error('題組太大。'); text += dec.decode(value, { stream: true }); }
  return cleanSet(JSON.parse(text));
}
