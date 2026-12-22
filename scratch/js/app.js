import { h, $, dialog, toast, download, pickFile } from './dom.js';
import { store, cleanSet, encodeSet, decodeSet, newId } from './store.js';
import { UNITS, LEVELS, BUILTIN } from './problems.js';
import { openWorkbench } from './workbench.js';

const root = $('#app');
let leave = null;
const passed = (p) => { const d = store.done(p.id); return !!d && d.passed === d.total; };

// 闖關路徑：每題一個圓圈，單數題在上、雙數題在下，用虛線連到下一題
function link(down) {
  const box = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), line = document.createElementNS(box.namespaceURI, 'line');
  for (const [k, v] of Object.entries({ viewBox: '0 0 100 38', preserveAspectRatio: 'none', 'aria-hidden': 'true' })) box.setAttribute(k, v);
  for (const [k, v] of Object.entries({ x1: 0, x2: 100, y1: down ? 0 : 38, y2: down ? 38 : 0 })) line.setAttribute(k, v);
  box.append(line); return box;
}
function path(problems, next) {
  return h('ol', { class: 'path' }, problems.map((p, i) => {
    const d = store.done(p.id), ok = passed(p), level = p.level ? LEVELS[p.level - 1] : '';
    const state = ok ? '完成' : d ? `${d.passed} / ${d.total}` : p === next ? '下一題' : p.demo ? '示範題' : '';
    return h('li', { class: `lv${p.level ?? 0}${ok ? ' ok' : ''}${p === next ? ' now' : ''}` }, link(i % 2 === 0),
      h('a', { href: `#/p/${p.id}`, 'aria-label': [`第 ${i + 1} 題 ${p.title}`, level, state].filter(Boolean).join('，') },
        h('i', {}, ok ? '✓' : String(i + 1)), h('span', {}, p.title), h('small', {}, ok ? '' : state)));
  }));
}
function home() {
  document.title = '積木程式練習';
  const next = BUILTIN.find((p) => !passed(p)), count = BUILTIN.filter(passed).length;
  const total = (l) => `${l.filter(passed).length} / ${l.length} 完成`;
  root.replaceChildren(h('main', { class: 'home' },
    h('header', { class: 'lead' }, h('div', {}, h('h1', {}, '積木程式練習'), h('p', {}, `${store.who ? store.who + '，' : ''}已完成 ${count} / ${BUILTIN.length} 題。想從哪一題開始都可以。`)),
      next ? h('a', { class: 'button primary big', href: `#/p/${next.id}` }, `${count ? '繼續' : '開始'}：${next.title}`) : h('strong', {}, '全部完成了！')),
    h('p', { class: 'legend' }, LEVELS.map((l, i) => h('span', { class: `lv${i + 1}` }, h('i', {}), l))),
    ...UNITS.map((u, i) => h('section', { class: 'stage' + (u.problems.includes(next) ? ' here' : '') }, h('div', {}, h('h2', {}, `第 ${i + 1} 關　${u.name}`), h('p', {}, u.about), h('p', {}, total(u.problems))), path(u.problems, next))),
    ...store.sets.map((s) => h('section', { class: 'stage' }, h('div', {}, h('h2', {}, s.name), h('p', {}, '老師的題組'), h('p', {}, total(s.problems)), h('a', { href: `#/edit/${s.id}` }, '編輯與分享')), path(s.problems))),
    h('footer', { class: 'foot' },
      h('div', { class: 'row' }, h('button', { onclick: rename }, store.who ? `${store.who}（改名字）` : '填寫班級座號姓名'), h('button', { onclick: report }, '下載成績'), h('button', { onclick: reset }, '換人使用')),
      h('div', { class: 'row' }, h('a', { class: 'button', href: '#/edit/new' }, '老師出題'), h('button', { onclick: importSet }, '匯入題組檔')),
      h('p', { class: 'note' }, '進度只存在這台電腦的這個瀏覽器，不會上傳。共用電腦下課前請先下載成績，再按「換人使用」。'))));
}
async function rename() { const v = await dialog({ title: '班級座號姓名', input: true, value: store.who, ok: '儲存' }); if (v) { store.who = v; home(); } }
async function reset() {
  if (!await dialog({ title: '換人使用？', text: '會清掉這個瀏覽器裡的姓名、進度和積木，不能復原。老師的題組會留著。', ok: '清掉並換人' })) return;
  store.reset(); home();
}
async function report() {
  if (!store.who) { const v = await dialog({ title: '先填班級座號姓名', input: true, ok: '儲存' }); if (!v) return; store.who = v; home(); }
  const cell = (v) => { let s = String(v); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const rows = [['姓名', '單元', '題目', '通過測資', '全部測資', '評分次數', '最佳成績時間']];
  const all = [...BUILTIN, ...store.sets.flatMap((s) => s.problems.map((p) => ({ ...p, unit: s.name })))];
  for (const p of all) { const d = store.done(p.id); if (d) rows.push([store.who, p.unit, p.title, d.passed, d.total, store.tries(p.id), new Date(d.at).toLocaleString('zh-TW')]); }
  if (rows.length === 1) return toast('還沒有評分紀錄，先去做一題吧');
  download(`${store.who}-積木練習成績.csv`, '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n'), 'text/csv');
}
async function importSet() {
  try { await accept(cleanSet(JSON.parse(await pickFile('.json')))); } catch (e) { toast(e instanceof SyntaxError ? '這不是題組檔。' : e.message); }
}
async function accept(set) {
  const old = store.sets.some((s) => s.id === set.id);
  if (await dialog({ title: `加入題組「${set.name}」？`, text: `共 ${set.problems.length} 題。${old ? '會取代這個瀏覽器裡同一份舊題組。' : ''}`, ok: '加入' })) { store.saveSet(set); toast('已加入'); }
  if (location.hash === '' || location.hash === '#/') home(); else location.hash = '#/';
}

// ---- 老師出題 ----
function editor(id) {
  document.title = '老師出題 - 積木程式練習';
  const src = store.sets.find((s) => s.id === id);
  const set = src ? structuredClone(src) : { id: newId(), name: '', problems: [] };
  const blank = () => ({ title: '', desc: '', hint: '', cases: [{ in: '', out: '' }] });
  if (!set.problems.length) set.problems.push(blank());
  const list = h('div'), link = h('div');
  const bind = (o, k, tag, props) => { const el = h(tag, { ...props, value: o[k] ?? '', oninput: () => { o[k] = el.value; link.replaceChildren(); } }); return el; };
  const field = (text, el) => h('label', { class: 'field' }, h('span', {}, text), el);
  const draw = () => { link.replaceChildren(); list.replaceChildren(...set.problems.map((p, i) => h('fieldset', {}, h('legend', {}, `第 ${i + 1} 題`),
    field('題目名稱', bind(p, 'title', 'input', { type: 'text', maxlength: 60 })), field('題目說明', bind(p, 'desc', 'textarea', { rows: 3 })), field('提示（可不填）', bind(p, 'hint', 'input', { type: 'text' })),
    h('p', { class: 'note' }, '測資：第 1、2 組會顯示成題目的範例。輸入用空白或換行隔開。'),
    p.cases.map((c, j) => h('div', { class: 'case' }, field(`輸入 ${j + 1}`, bind(c, 'in', 'textarea', { rows: 2 })), field(`正確輸出 ${j + 1}`, bind(c, 'out', 'textarea', { rows: 2 })),
      p.cases.length > 1 && h('button', { 'aria-label': `刪除第 ${i + 1} 題的測資 ${j + 1}`, onclick: () => { p.cases.splice(j, 1); draw(); } }, '刪除'))),
    h('div', { class: 'row' }, h('button', { onclick: () => { p.cases.push({ in: '', out: '' }); draw(); } }, '增加測資'),
      set.problems.length > 1 && h('button', { onclick: async () => { if (await dialog({ title: `刪除第 ${i + 1} 題？`, ok: '刪除' })) { set.problems.splice(i, 1); draw(); } } }, '刪除這一題'))))); };
  const check = () => {
    const bad = set.problems.findIndex((p) => !p.title.trim() || !p.desc.trim() || p.cases.some((c) => !c.out.trim()));
    if (!set.name.trim()) { toast('請填題組名稱'); return null; }
    if (bad >= 0) { toast(`第 ${bad + 1} 題還沒填完：名稱、說明和每組正確輸出都要有`); return null; }
    const c = cleanSet(set); store.saveSet(c); return c;
  };
  draw();
  root.replaceChildren(h('main', { class: 'editor' }, h('h1', {}, '老師出題'), field('題組名稱', bind(set, 'name', 'input', { type: 'text', maxlength: 60 })), list,
    h('div', { class: 'row' }, h('button', { onclick: () => { set.problems.push(blank()); draw(); } }, '增加一題')),
    h('div', { class: 'row bar' }, h('button', { class: 'primary', onclick: () => { if (check()) { toast('已儲存'); location.hash = '#/'; } } }, '儲存'),
      h('button', { onclick: share }, '產生分享連結'), h('button', { onclick: () => { const c = check(); if (c) download(`${c.name}.json`, JSON.stringify(c, null, 1), 'application/json'); } }, '下載題組檔'),
      src && h('button', { onclick: async () => { if (await dialog({ title: `刪除題組「${src.name}」？`, text: '只會從這個瀏覽器刪除。', ok: '刪除' })) { store.removeSet(src.id); location.hash = '#/'; } } }, '刪除題組'), h('a', { href: '#/' }, '不儲存，回首頁')), link));
  async function share() {
    const c = check(); if (!c) return;
    const url = `${location.origin}${location.pathname}#/share/${await encodeSet(c)}`;
    const f = h('input', { type: 'text', readonly: true, value: url, 'aria-label': '分享連結', onfocus: () => f.select() });
    link.replaceChildren(h('p', {}, '學生打開這個連結就會拿到題組。題目和答案都寫在連結裡，改了題目要重新產生。', url.length > 8000 ? ' 這個連結很長，有些通訊軟體會截斷，建議改傳題組檔。' : ''), h('div', { class: 'row' }, f, h('button', { class: 'primary', onclick: () => navigator.clipboard.writeText(url).then(() => toast('已複製連結'), () => f.select()) }, '複製連結')));
  }
}

async function route() {
  leave?.(); leave = null;
  $('#toast').classList.remove('on');
  const [, page, arg] = location.hash.match(/^#\/(\w+)\/(.+)$/) ?? [];
  $('#top').hidden = !page;
  window.scrollTo(0, 0);
  if (page === 'p') {
    const group = [BUILTIN, ...store.sets.map((s) => s.problems)].find((l) => l.some((p) => p.id === arg));
    if (group) { const i = group.findIndex((p) => p.id === arg), p = group[i]; document.title = `${p.title} - 積木程式練習`; $('#where').textContent = p.title; leave = openWorkbench(root, p, group[i + 1]); return; }
    toast('找不到這一題，可能要先加入老師的題組'); return home();
  }
  $('#where').textContent = '';
  if (page === 'edit') return editor(arg);
  home();
  if (page === 'share') { $('#top').hidden = true; try { await accept(await decodeSet(arg)); } catch { toast('分享連結不完整，請老師再傳一次'); } }
}
window.addEventListener('hashchange', route);
window.addEventListener('pagehide', () => { leave?.(); leave = null; });
window.addEventListener('pageshow', (e) => { if (e.persisted) route(); });
route();
