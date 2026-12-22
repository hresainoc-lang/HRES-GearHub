// 官方 scratch-blocks 的設定、工具箱，以及「積木 ⇄ 語法樹」互轉
import * as B from '../vendor/scratch-blocks/main.mjs';
import { SPEC, CATS, isInput, isBody } from './spec.js';
import { h, dialog } from './dom.js';
export { B };

B.ScratchMsgs.setLocale('zh-tw');
const T = (key) => B.Msg[key] ?? key;
const HAT = 'event_whenflagclicked';
const MEDIA = 'vendor/scratch-blocks/media/';
const OP_OF = new Map(Object.entries(SPEC).map(([op, s]) => [s.type, op]));

// Scratch 的分類顏色
const COLOURS = {
  motion: ['#4C97FF', '#4280D7', '#3373CC'], looks: ['#9966FF', '#855CD6', '#774DCB'], sounds: ['#CF63CF', '#C94FC9', '#BD42BD'],
  control: ['#FFAB19', '#EC9C13', '#CF8B17'], event: ['#FFBF00', '#E6AC00', '#CC9900'], sensing: ['#5CB1D6', '#47A8D1', '#2E8EB8'],
  pen: ['#0fBD8C', '#0DA57A', '#0B8E69'], operators: ['#59C059', '#46B946', '#389438'], data: ['#FF8C1A', '#FF8000', '#DB6E00'],
  data_lists: ['#FF661A', '#FF5500', '#E64D00'], more: ['#FF6680', '#FF4D6A', '#FF3355'], textField: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
};
const styles = Object.fromEntries(Object.entries(COLOURS).map(([k, [colourPrimary, colourSecondary, colourTertiary]]) => [k, { colourPrimary, colourSecondary, colourTertiary, colourQuaternary: colourTertiary }]));
const theme = new B.Theme('default', styles);
const THEME_OF = { looks: 'looks', events: 'event', control: 'control', sensing: 'sensing', operators: 'operators', variables: 'data', myBlocks: 'more' };

const xml = (s) => String(s).replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const def = (a) => (typeof a.def === 'string' && a.def.startsWith('@') ? a.def.slice(1).replace(/^\w+/, (k) => T(k)) : String(a.def));
function shadow(a, value) {
  const number = a.shadow !== 'text' && (value === '' || (value.trim() !== '' && Number.isFinite(Number(value))));
  return number ? `<shadow type="${a.shadow}"><field name="NUM">${xml(value)}</field></shadow>` : `<shadow type="text"><field name="TEXT">${xml(value)}</field></shadow>`;
}

function toolbox() {
  const block = (op) => `<block type="${SPEC[op].type}">${SPEC[op].args.filter((a) => a.shadow).map((a) => `<value name="${a.slot}">${shadow(a, def(a))}</value>`).join('')}</block>`;
  const sep = '<sep gap="36"/>';
  const items = {
    looks: ['sayfor', 'say', 'thinkfor', 'think'],
    control: ['wait', 0, 'repeat', 'forever', 0, 'if', 'ifelse', 'waituntil', 'until', 0, 'stop'],
    sensing: ['ask', 'answer', 0, 'timer', 'resettimer', 0, 'current', 'days2000', 0, 'username'],
    operators: ['add', 'sub', 'mul', 'div', 0, 'random', 0, 'gt', 'lt', 'eq', 0, 'and', 'or', 'not', 0, 'join', 'letter', 'length', 'contains', 0, 'mod', 'round', 0, 'math'],
  };
  return `<xml>${Object.entries(CATS).map(([id, msg]) => {
    const [c, , c3] = COLOURS[THEME_OF[id]];
    const custom = { variables: ' custom="VARIABLE"', myBlocks: ' custom="PROCEDURE"' }[id] ?? '';
    const body = id === 'events' ? `<block type="${HAT}"/>` : (items[id] ?? []).map((op) => (op ? block(op) : sep)).join('');
    return `<category name="${xml(T(msg))}" toolboxitemid="${id}" colour="${c}" secondaryColour="${c3}"${custom}>${body}</category>`;
  }).join('')}</xml>`;
}

const common = () => ({
  theme, media: MEDIA, comments: true, collapse: false, sounds: false, trashcan: false, modalInputs: false,
  grid: { spacing: 40, length: 2, colour: '#ddd' }, move: { wheel: true, drag: true, scrollbars: true },
});
export function injectEditor(el) {
  const ws = B.inject(el, { ...common(), toolbox: toolbox(), maxInstances: { [HAT]: 1 }, zoom: { controls: true, wheel: true, pinch: true, startScale: 0.675 } });
  ws.registerToolboxCategoryCallback('VARIABLE', B.ScratchVariables.getVariablesCategory);
  ws.registerToolboxCategoryCallback('PROCEDURE', B.ScratchProcedures.getProceduresCategory);
  // 積木旁的勾選框：變數和清單預設勾選，詢問的答案、計時器等預設不勾；試跑時只顯示勾選的
  const flyout = ws.getFlyout(), off = new Set(), on = new Set();
  const isData = (b) => b.type === 'data_variable' || b.type === 'data_listcontents';
  const sync = () => { for (const b of flyout.getWorkspace().getTopBlocks()) flyout.setCheckboxState(b.id, isData(b) ? !off.has(b.id) : on.has(b.type)); };
  flyout.getWorkspace().addChangeListener((e) => {
    if (e.element !== 'checkbox') return;
    const b = flyout.getWorkspace().getBlockById(e.blockId);
    if (b) (isData(b) ? off : on)[isData(b) !== e.newValue ? 'add' : 'delete'](isData(b) ? b.id : b.type);
  });
  const key = (v) => (v.getType() === 'list' ? 'l:' : 'v:') + v.getName();
  ws.monitors = {
    shown: on,
    hidden: () => new Set(ws.getVariableMap().getAllVariables().filter((v) => off.has(v.getId())).map(key)),
    setHidden(keys) { for (const v of ws.getVariableMap().getAllVariables()) off[keys.has(key(v)) ? 'add' : 'delete'](v.getId()); sync(); },
  };
  // 變數、清單、函式積木有增減時，更新工具箱
  let timer;
  const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { const tb = ws.getToolbox(); if (!ws.rendered || !tb) return; tb.runAfterRerender(sync); tb.forceRerender(); }, 30); };
  const E = B.Events, isProto = (x) => x === 'procedures_prototype' || x === 'procedures_definition';
  ws.addChangeListener((e) => {
    if ([E.VAR_CREATE, E.VAR_RENAME, E.VAR_DELETE].includes(e.type)) refresh();
    if (e.type === E.BLOCK_CREATE || e.type === E.BLOCK_DELETE) { if (/procedures_|event_whenflag/.test(JSON.stringify(e.json ?? e.oldJson ?? ''))) refresh(); }
    if (e.type === E.BLOCK_CHANGE && e.element === 'mutation' && isProto(ws.getBlockById(e.blockId)?.type)) refresh();
  });
  ws.refreshPalette = refresh;
  return ws;
}
export const injectViewer = (el) => B.inject(el, { ...common(), readOnly: true, zoom: { controls: true, startScale: 0.6 } });

// ---- 對話框：文字與官方相同，外觀自己做 ----
B.dialog.setAlert((text, done) => { dialog({ title: text, cancel: null }).then(() => done?.()); });
B.dialog.setConfirm((text, done) => { dialog({ title: text }).then((ok) => done(!!ok)); });
B.dialog.setPrompt((text, value, done) => { dialog({ title: text, input: true, value }).then((v) => done(v)); });
B.ScratchVariables.setPromptHandler((message, value, done, title) => {
  dialog({ title: title || message, text: title ? message : '', input: true, value }).then((v) => done(v ?? '', [], {}));
});
// 「建立一個積木」
B.ScratchProcedures.externalProcedureDefCallback = (mutation, done) => {
  const area = h('div', { class: 'proc-area' });
  let result = null, ws = null;
  const add = (method) => () => { root[method](); };
  const card = (title, sub, icon, method) => h('button', { type: 'button', class: 'proc-card', onclick: add(method) }, h('span', { class: 'proc-icon ' + icon, 'aria-hidden': 'true' }, icon === 'label' ? 'text' : ''), h('b', {}, title), sub && h('small', {}, sub));
  const warp = h('input', { type: 'checkbox', onchange: () => root.setWarp(warp.checked) });
  const box = h('dialog', { class: 'dlg proc-dlg', onclose: () => { B.WidgetDiv.hide(); const main = B.getMainWorkspace(); if (main) B.getFocusManager().focusTree(main); ws.dispose(); box.remove(); if (result) done(result); } },
    h('h2', {}, '建立一個積木'), area,
    h('div', { class: 'proc-cards' }, card('添加輸入方塊', '數字或文字', 'round', 'addStringNumberExternal'), card('添加輸入方塊', '布林值', 'hex', 'addBooleanExternal'), card('添加說明文字', '', 'label', 'addLabelExternal')),
    h('label', { class: 'row' }, warp, '執行完畢再更新畫面'),
    h('div', { class: 'row end' }, h('button', { type: 'button', onclick: () => box.close() }, '取消'), h('button', { type: 'button', class: 'primary', onclick: () => { B.WidgetDiv.hide(); result = root.mutationToDom(true); box.close(); } }, '確定')));
  document.body.append(box);
  box.showModal();
  // 積木的文字輸入框預設放在 body，會被對話框蓋住，所以先移進對話框
  const main = B.getMainWorkspace();
  B.common.setParentContainer(box);
  B.WidgetDiv.createDom(); B.DropDownDiv.createDom();
  box.addEventListener('close', () => { B.common.setParentContainer(document.body); B.WidgetDiv.createDom(); B.DropDownDiv.createDom(); if (main) B.common.setMainWorkspace(main); });
  ws = B.inject(area, { theme, media: MEDIA, comments: false, sounds: false, trashcan: false, modalInputs: false, scrollbars: true, zoom: { controls: false, wheel: false, startScale: 0.9 } });
  const root = ws.newBlock('procedures_declaration');
  root.setMovable(false); root.setDeletable(false); root.contextMenu = false;
  ws.addChangeListener(() => {
    root.onChangeFn();
    const m = ws.getMetrics(), { x, y } = root.getRelativeToSurfaceXY(), s = ws.scale;
    const w = m.viewWidth / s, wide = root.width > w - 20;
    root.moveBy((wide ? w - root.width - 10 : (w - root.width) / 2) - x, (m.viewHeight / s - root.height) / 2 - y);
  });
  root.domToMutation(mutation); root.initSvg(); root.render();
  warp.checked = root.getWarp();
  setTimeout(() => root.focusLastEditor_());
};

// 給提示文字用的積木名稱：官方文字，空格畫成 ◯ 或 ⬡
const slots = (code) => code.replace(/%b/g, '⬡').replace(/%[sn]/g, '◯');
export function label(node) {
  if (node.op === 'call') return slots(node.name);
  if (node.op === 'arg' || node.op === 'argb') return node.N;
  const s = SPEC[node.op];
  if (s.msg === '%1') return node.V ?? node.L;
  const args = s.args.filter((a) => !isBody(a));
  if (node.op === 'stop') return `${T(s.msg)} ${T(args[0].options[node.M])}`;
  const text = T(s.msg).replace(/%(\d)/g, (_, i) => {
    const a = args[i - 1];
    return a.type === 'menu' ? T(a.options[node[a.name]]) : a.type === 'var' || a.type === 'list' ? node[a.name] : a.type === 'bool' ? '⬡' : '◯';
  });
  return (node.op === 'ifelse' ? `${text} ${T('CONTROL_ELSE')}` : text).trim();
}

// ---- 積木 → 語法樹 ----
export function toProgram(ws) {
  const read = (b) => {
    if (b.isShadow() || b.type === 'text' || b.type.startsWith('math_')) return { op: 'lit', v: String(b.getFieldValue('TEXT') ?? b.getFieldValue('NUM') ?? '') };
    if (b.type === 'procedures_call') {
      const kinds = b.getProcCode().match(/%[sbn]/g) ?? [];
      return { op: 'call', id: b.id, name: b.getProcCode(), args: b.argumentIds_.map((x, i) => { const c = b.getInputTargetBlock(x); return c ? read(c) : kinds[i] === '%b' ? { op: 'false' } : { op: 'lit', v: '' }; }) };
    }
    const op = OP_OF.get(b.type);
    if (!op) throw new Error(`不支援的積木：${b.type}`);
    if (op === 'arg' || op === 'argb') return { op, id: b.id, N: b.getFieldValue('VALUE') };
    const node = { op, id: b.id };
    for (const a of SPEC[op].args) {
      if (isBody(a)) node[a.name] = chain(b.getInputTargetBlock(a.slot));
      else if (isInput(a)) { const c = b.getInputTargetBlock(a.slot); node[a.name] = c ? read(c) : a.type === 'bool' ? { op: 'false' } : { op: 'lit', v: '' }; }
      else node[a.name] = a.type === 'menu' ? b.getFieldValue(a.slot) : b.getField(a.slot).getText();
    }
    return node;
  };
  const chain = (b) => { const out = []; for (; b; b = b.getNextBlock()) out.push(read(b)); return out; };
  const top = ws.getTopBlocks(true), hat = top.find((b) => b.type === HAT);
  return {
    hasHat: !!hat, main: chain(hat?.getNextBlock() ?? null),
    procs: top.filter((b) => b.type === 'procedures_definition').map((d) => {
      const m = d.getInputTargetBlock('custom_block');
      return { name: m.getProcCode(), params: [...m.displayNames_], body: chain(d.getNextBlock()) };
    }),
  };
}

// ---- 語法樹 → 積木 XML。limit：只顯示前幾個積木（參考解答逐步顯示） ----
export function toXml(prog, limit = Infinity) {
  const vars = new Map();
  const field = (slot, name, type) => { const k = `${type}/${name}`; if (!vars.has(k)) vars.set(k, { name, type, id: `v${type}_${name}` }); return `<field name="${slot}" id="${xml(vars.get(k).id)}" variabletype="${type}">${xml(name)}</field>`; };
  const kinds = (code) => (code.match(/%[sbn]/g) ?? []);
  const argId = (p, i) => `arg_${p.name}_${i}`;
  let left = limit;
  const value = (slot, e, a) => (e.op === 'false' ? '' : `<value name="${xml(slot)}">${a.type === 'bool' ? '' : shadow(a, e.op === 'lit' ? e.v : def(a))}${e.op === 'lit' ? '' : build(e)}</value>`);
  function build(e, next = '', pos = '') {
    const wrap = (type, inner) => `<block type="${type}"${pos}>${inner}${next && `<next>${next}</next>`}</block>`;
    if (e.op === 'arg' || e.op === 'argb') return wrap(SPEC[e.op].type, `<field name="VALUE">${xml(e.N)}</field>`);
    if (e.op === 'call') {
      const p = prog.procs.find((x) => x.name === e.name) ?? { name: e.name };
      const ks = kinds(e.name);
      return wrap('procedures_call', `<mutation proccode="${xml(e.name)}" argumentids="${xml(JSON.stringify(ks.map((_, i) => argId(p, i))))}" warp="false"/>` + e.args.map((x, i) => value(argId(p, i), x, { type: ks[i] === '%b' ? 'bool' : 'text', shadow: 'text', def: '' })).join(''));
    }
    // 先處理格子，再處理內層，內層的積木才會照順序算進 limit
    const s = SPEC[e.op];
    const inner = s.args.map((a) => {
      if (isInput(a)) return value(a.slot, e[a.name], a);
      if (isBody(a)) { const c = chain(e[a.name]); return c && `<statement name="${a.slot}">${c}</statement>`; }
      return a.type === 'menu' ? `<field name="${a.slot}">${xml(e[a.name])}</field>` : field(a.slot, e[a.name], a.type === 'list' ? 'list' : '');
    }).join('');
    return wrap(s.type, inner);
  }
  function chain(list) {
    const shown = [];
    for (const s of list) { if (left <= 0) break; left--; shown.push(countingBuild(s)); }
    return shown.reduceRight((next, make) => make(next), '');
  }
  const countingBuild = (s) => { const base = build(s, '\u0001'); return (next) => (next ? base.replace('\u0001', () => next) : base.replace('<next>\u0001</next>', '')); };
  let y = 30, out = '';
  const at = () => ` x="30" y="${y}"`;
  for (const p of prog.procs) {
    const ks = kinds(p.name), ids = JSON.stringify(ks.map((_, i) => argId(p, i)));
    const args = ks.map((k, i) => `<value name="${xml(argId(p, i))}"><block type="argument_reporter_${k === '%b' ? 'boolean' : 'string_number'}"><field name="VALUE">${xml(p.params[i])}</field></block></value>`).join('');
    const body = chain(p.body);
    out += `<block type="procedures_definition"${at()}><statement name="custom_block"><block type="procedures_prototype"><mutation proccode="${xml(p.name)}" argumentids="${xml(ids)}" argumentnames="${xml(JSON.stringify(p.params))}" argumentdefaults="${xml(JSON.stringify(ks.map((k) => (k === '%b' ? 'false' : ''))))}" warp="false"/>${args}</block></statement>${body && `<next>${body}</next>`}</block>`;
    y += 200 + 70 * statements(p.body);
  }
  const main = chain(prog.main);
  out += `<block type="${HAT}"${at()}>${main && `<next>${main}</next>`}</block>`;
  y += 200 + 70 * statements(prog.main);
  for (const l of prog.loose ?? []) { out += (Array.isArray(l) ? chain(l) : build(l)).replace(/^<block type="(\w+)"/, `<block type="$1"${at()}`); y += 200; }
  return `<xml><variables>${[...vars.values()].map((v) => `<variable type="${v.type}" id="${xml(v.id)}" islocal="false" iscloud="false">${xml(v.name)}</variable>`).join('')}</variables>${out}</xml>`;
}
const statements = (l) => l.reduce((k, s) => k + 1 + (s.op === 'call' ? 0 : SPEC[s.op].args.filter(isBody).reduce((m, a) => m + statements(s[a.name]), 0)), 0);
export const countStatements = (prog) => statements(prog.main) + prog.procs.reduce((k, p) => k + statements(p.body), 0);
export const EMPTY = `<xml><block type="${HAT}" x="40" y="40"/></xml>`;

export function load(ws, text) {
  const dom = B.utils.xml.textToDom(text);
  B.Events.disable();
  try { B.clearWorkspaceAndLoadFromXml(dom, ws); } finally { B.Events.enable(); }
  ws.clearUndo();
  ws.refreshPalette?.();
}
export const save = (ws) => B.utils.xml.domToText(B.Xml.workspaceToDom(ws));

// ---- 操作指引：找出和示範解答第一個不同的地方 ----
export function nextStep(ws, target) {
  const { hasHat, main: mine } = toProgram(ws);
  if (!hasHat) return { cat: 'events', text: `從【${T(CATS.events)}】拿「${T('EVENT_WHENFLAGCLICKED').replace(/ *%1 */, '綠旗')}」` };
  const hasVar = (name, type) => ws.getVariableMap().getVariablesOfType(type).some((v) => v.getName() === name);
  const take = (node, where) => {
    const s = SPEC[node.op];
    for (const a of s.args) {
      if (a.type === 'var' && !hasVar(node.V, '')) return { cat: 'variables', text: `到【${T(CATS.variables)}】按「${T('NEW_VARIABLE')}」，取名「${node.V}」` };
      if (a.type === 'list' && !hasVar(node.L, 'list')) return { cat: 'variables', text: `到【${T(CATS.variables)}】按「${T('NEW_LIST')}」，取名「${node.L}」` };
    }
    return { cat: s.cat, text: `從【${T(CATS[s.cat])}】拿「${label(node)}」，${where}` };
  };
  const cmpExpr = (m, t, owner, nth) => {
    const slot = nth ? `「${label(owner)}」的第 ${nth} 個空格` : `「${label(owner)}」的空格`;
    if (t.op === 'lit') {
      if (m.op !== 'lit') return { id: m.id, text: `把${slot}裡的「${label(m)}」拿走，改成 ${t.v}` };
      return m.v === t.v ? null : { id: owner.id, text: `把${slot}改成 ${t.v}` };
    }
    return m.op !== t.op ? take(t, `放進${slot}`) : cmpNode(m, t);
  };
  const cmpNode = (m, t) => {
    const args = SPEC[t.op].args;
    // 先看選單，變數或功能選對了再看格子
    for (const a of args) if (!isInput(a) && !isBody(a) && m[a.name] !== t[a.name]) {
      if ((a.type === 'var' && !hasVar(t.V, '')) || (a.type === 'list' && !hasVar(t.L, 'list'))) return take(t, '');
      return { id: m.id, text: `把「${label(m)}」的選單改成「${a.type === 'menu' ? T(a.options[t[a.name]]) : t[a.name]}」` };
    }
    // 第幾個空格照畫面上的順序算，中文語序可能和參數順序不同
    const shown = [...T(SPEC[t.op].msg).matchAll(/%(\d)/g)].map((x) => args.filter((a) => !isBody(a))[x[1] - 1]).filter((a) => a && isInput(a));
    for (const a of [...shown, ...args.filter(isBody)]) {
      if (t.op === 'ask' && t.A.op === 'lit') continue; // 詢問的文字可以自己寫
      const r = isInput(a) ? cmpExpr(m[a.name], t[a.name], m, shown.length > 1 ? shown.indexOf(a) + 1 : 0)
        : cmpList(m[a.name], t[a.name], `放進「${label(m)}」的${a.name === 'ELSE' ? '「否則」' : ''}裡面`);
      if (r) return r;
    }
    return null;
  };
  const cmpList = (ml, tl, firstWhere) => {
    for (let i = 0; i < tl.length; i++) {
      if (!ml[i] || ml[i].op !== tl[i].op) return take(tl[i], i ? `接在「${label(tl[i - 1])}」下面` : firstWhere);
      const r = cmpNode(ml[i], tl[i]);
      if (r) return r;
    }
    return ml.length > tl.length ? { id: ml[tl.length].id, text: `「${label(ml[tl.length])}」是多的，拖回左邊積木區丟掉` } : null;
  };
  return cmpList(mine, target.main, '接在「當綠旗被點擊」下面');
}
