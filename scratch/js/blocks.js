// 官方 scratch-blocks 的設定、工具箱，以及「積木 ⇄ 語法樹」互轉
import * as B from '../vendor/scratch-blocks/main.mjs';
import { SPEC, CATS, MENUS, REPLACED, opOf, isInput, isBody } from './spec.js';
import { h, dialog } from './dom.js';
export { B };

B.ScratchMsgs.setLocale('zh-tw');
const T = (key) => B.Msg[key] ?? key;
const HAT = 'event_whenflagclicked';
const MEDIA = 'vendor/scratch-blocks/media/';

// 比賽用積木：官方套件沒有的幾塊，用同一套積木引擎自己定義
Object.assign(B.Msg, { NEW_VARIABLE: '建立變數', NEW_LIST: '建立新清單', NEW_PROCEDURE: '建立函式' });
const val = (name, check) => ({ type: 'input_value', name, ...(check && { check }) }), drop = (menu) => ({ type: 'field_dropdown', name: 'OP', options: MENUS[menu] });
const define = (type, message0, args0, extensions, more) => ({ type, message0, args0, extensions, ...more });
B.common.defineBlocksWithJsonArray([
  define('contest_debug', '輸出至訊息視窗 %1', [val('MESSAGE')], ['colours_looks', 'shape_statement']),
  define('contest_answer', T('SENSING_ANSWER'), [], ['colours_sensing', 'output_string']),
  define('contest_loop', '重複 %1 %2', [drop('loop'), val('CONDITION', 'Boolean')], ['colours_control', 'shape_statement'], { message1: '%1', args1: [{ type: 'input_statement', name: 'SUBSTACK' }] }),
  define('contest_flow', '%1', [drop('flow')], ['colours_control', 'shape_end']),
  define('contest_bool', '%1', [drop('bool')], ['colours_operators', 'output_boolean']),
  define('contest_compare', '%1 %2 %3', [val('OPERAND1'), drop('compare'), val('OPERAND2')], ['colours_operators', 'output_boolean']),
  define('contest_logic', '%1 %2 %3', [val('OPERAND1', 'Boolean'), drop('logic'), val('OPERAND2', 'Boolean')], ['colours_operators', 'output_boolean']),
  define('contest_arithmetic', '%1 %2 %3', [val('NUM1'), drop('arith'), val('NUM2')], ['colours_operators', 'output_number']),
  define('contest_length', '取得 %1 的長度', [val('STRING')], ['colours_operators', 'output_number']),
]);

// Scratch 的分類顏色
const COLOURS = {
  motion: ['#4C97FF', '#4280D7', '#3373CC'], looks: ['#9966FF', '#855CD6', '#774DCB'], sounds: ['#CF63CF', '#C94FC9', '#BD42BD'],
  control: ['#FFAB19', '#EC9C13', '#CF8B17'], event: ['#FFBF00', '#E6AC00', '#CC9900'], sensing: ['#5CB1D6', '#47A8D1', '#2E8EB8'],
  pen: ['#0fBD8C', '#0DA57A', '#0B8E69'], operators: ['#59C059', '#46B946', '#389438'], data: ['#FF8C1A', '#FF8000', '#DB6E00'],
  data_lists: ['#FF661A', '#FF5500', '#E64D00'], more: ['#FF6680', '#FF4D6A', '#FF3355'], textField: ['#FFFFFF', '#FFFFFF', '#FFFFFF'],
};
const styles = Object.fromEntries(Object.entries(COLOURS).map(([k, [colourPrimary, colourSecondary, colourTertiary]]) => [k, { colourPrimary, colourSecondary, colourTertiary, colourQuaternary: colourTertiary }]));
const theme = new B.Theme('default', styles);
const THEME_OF = { looks: 'looks', control: 'control', operators: 'operators', variables: 'data', lists: 'data_lists', myBlocks: 'more' };

const xml = (s) => String(s).replace(/[<>&"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const def = (a) => (typeof a.def === 'string' && a.def.startsWith('@') ? a.def.slice(1).replace(/^\w+/, (k) => T(k)) : String(a.def));
function shadow(a, value) {
  const number = a.shadow !== 'text' && (value === '' || (value.trim() !== '' && Number.isFinite(Number(value))));
  return number ? `<shadow type="${a.shadow}"><field name="NUM">${xml(value)}</field></shadow>` : `<shadow type="text"><field name="TEXT">${xml(value)}</field></shadow>`;
}

function toolbox() {
  const block = (op) => `<block type="${SPEC[op].type}">${SPEC[op].args.some((a) => a.type === 'pick') ? `<field name="OP">${op}</field>` : ''}${SPEC[op].args.filter((a) => a.shadow).map((a) => `<value name="${a.slot}">${shadow(a, def(a))}</value>`).join('')}</block>`;
  const items = {
    special: ['ask', 'answer', 'say'],
    looks: ['debug'],
    control: ['if', 'ifelse', 'repeat', 'while', 'until', 'break'],
    operators: ['bool', 'eq', 'and', 'not', 'add', 'random', 'mod', 'round', 'math', 'join', 'letter', 'length', 'contains'],
  };
  return `<xml>${Object.entries(CATS).map(([id, msg]) => {
    const [c, , c3] = COLOURS[THEME_OF[id]] ?? ['#EF4444', '', '#DC2626'];
    const custom = { variables: ' custom="VARIABLE"', lists: ' custom="LIST"', myBlocks: ' custom="PROCEDURE"' }[id] ?? '';
    const body = (id === 'special' ? `<block type="${HAT}"/>` : '') + (items[id] ?? []).map(block).join('');
    return `<category name="${msg}" toolboxitemid="${id}" colour="${c}" secondaryColour="${c3}"${custom}>${body}</category>`;
  }).join('')}</xml>`;
}

const common = () => ({
  theme, media: MEDIA, comments: true, collapse: false, sounds: false, trashcan: false, modalInputs: false,
  grid: { spacing: 40, length: 2, colour: '#ddd' }, move: { wheel: true, drag: true, scrollbars: true },
});
export function injectEditor(el) {
  // 官方把變數和清單放在同一類，這裡分成兩類；沒有舞台，所以不放顯示和隱藏
  const dataBlocks = (lists) => {
    const all = B.ScratchVariables.getVariablesCategory(ws), cut = all.findIndex((x) => x.getAttribute('callbackKey') === 'CREATE_LIST');
    return (lists ? all.slice(cut) : all.slice(0, cut)).filter((x) => !/^data_(show|hide)/.test(x.getAttribute('type') ?? ''));
  };
  const ws = B.inject(el, { ...common(), toolbox: '<xml><category name="專用"></category></xml>', maxInstances: { [HAT]: 1 }, zoom: { controls: true, wheel: true, pinch: true, startScale: 0.675 } });
  ws.registerToolboxCategoryCallback('VARIABLE', () => dataBlocks(false));
  ws.registerToolboxCategoryCallback('LIST', () => dataBlocks(true));
  ws.registerToolboxCategoryCallback('PROCEDURE', B.ScratchProcedures.getProceduresCategory);
  ws.getFlyout().setRecyclingEnabled(false); // 「重複 當」和「重複 直到」型別相同，回收再用會混在一起
  ws.updateToolbox(toolbox()); // 分類的內容要先登記，才能放進完整的工具箱
  // 變數和清單旁的勾選框預設勾選；試跑時只顯示勾選的
  const flyout = ws.getFlyout(), off = new Set();
  const isData = (b) => b.type === 'data_variable' || b.type === 'data_listcontents';
  const sync = () => { for (const b of flyout.getWorkspace().getTopBlocks()) if (isData(b)) flyout.setCheckboxState(b.id, !off.has(b.id)); };
  flyout.getWorkspace().addChangeListener((e) => {
    if (e.element !== 'checkbox') return;
    const b = flyout.getWorkspace().getBlockById(e.blockId);
    if (b && isData(b)) off[e.newValue ? 'delete' : 'add'](b.id);
  });
  const key = (v) => (v.getType() === 'list' ? 'l:' : 'v:') + v.getName();
  ws.monitors = {
    hidden: () => new Set(ws.getVariableMap().getAllVariables().filter((v) => off.has(v.getId())).map(key)),
    setHidden(keys) { for (const v of ws.getVariableMap().getAllVariables()) off[keys.has(key(v)) ? 'add' : 'delete'](v.getId()); sync(); },
  };
  // 變數、清單、函式有增減時，更新工具箱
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
// 「建立函式」
B.ScratchProcedures.externalProcedureDefCallback = (mutation, done) => {
  const area = h('div', { class: 'proc-area' });
  let result = null, ws = null;
  const add = (method) => () => { root[method](); };
  const card = (title, sub, icon, method) => h('button', { type: 'button', class: 'proc-card', onclick: add(method) }, h('span', { class: 'proc-icon ' + icon, 'aria-hidden': 'true' }, icon === 'label' ? 'text' : ''), h('b', {}, title), sub && h('small', {}, sub));
  const warp = h('input', { type: 'checkbox', onchange: () => root.setWarp(warp.checked) });
  const box = h('dialog', { class: 'dlg proc-dlg', onclose: () => { B.WidgetDiv.hide(); const main = B.getMainWorkspace(); if (main) B.getFocusManager().focusTree(main); ws.dispose(); box.remove(); if (result) done(result); } },
    h('h2', {}, '建立函式'), area,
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
  if (s.msg === '%1' && (node.V ?? node.L)) return node.V ?? node.L;
  const args = s.args.filter((a) => !isBody(a));
  if (node.op === 'stop') return `${T(s.msg)} ${T(args[0].options[node.M])}`;
  const text = T(s.msg).replace(/%(\d)/g, (_, i) => {
    const a = args[i - 1];
    if (a.type === 'pick') return MENUS[a.menu].find((x) => x[1] === node.op)[0];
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
    const op = opOf(b.type, b.getField('OP')?.getValue());
    if (!op) throw new Error(`不支援的積木：${b.type}`);
    if (op === 'arg' || op === 'argb') return { op, id: b.id, N: b.getFieldValue('VALUE') };
    const node = { op, id: b.id };
    for (const a of SPEC[op].args) {
      if (a.type === 'pick') continue;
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
      if (a.type === 'pick') return `<field name="OP">${e.op}</field>`;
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
  // 以前存檔裡的官方積木，換成對應的比賽用積木（輸入欄位名稱相同）
  for (const el of dom.querySelectorAll('block')) {
    const to = REPLACED[el.getAttribute('type')];
    if (!to) continue;
    el.setAttribute('type', to[0]);
    if (to[1]) { const f = B.utils.xml.createElement('field'); f.setAttribute('name', 'OP'); f.textContent = to[1]; el.prepend(f); }
  }
  B.Events.disable();
  try { B.clearWorkspaceAndLoadFromXml(dom, ws); } finally { B.Events.enable(); }
  ws.clearUndo();
  ws.refreshPalette?.();
}
export const save = (ws) => B.utils.xml.domToText(B.Xml.workspaceToDom(ws));

// ---- 操作指引：找出和示範解答第一個不同的地方 ----
export function nextStep(ws, target) {
  const { hasHat, main: mine } = toProgram(ws);
  if (!hasHat) return { cat: 'special', text: `從【${CATS.special}】拿「${T('EVENT_WHENFLAGCLICKED').replace(/ *%1 */, '綠旗')}」` };
  const hasVar = (name, type) => ws.getVariableMap().getVariablesOfType(type).some((v) => v.getName() === name);
  const take = (node, where) => {
    const s = SPEC[node.op];
    for (const a of s.args) {
      if (a.type === 'var' && !hasVar(node.V, '')) return { cat: 'variables', text: `到【${CATS.variables}】按「${T('NEW_VARIABLE')}」，取名「${node.V}」` };
      if (a.type === 'list' && !hasVar(node.L, 'list')) return { cat: 'lists', text: `到【${CATS.lists}】按「${T('NEW_LIST')}」，取名「${node.L}」` };
    }
    // 工具箱裡的積木選單停在第一項，名稱要照學生看到的樣子說
    const p = s.args.find((a) => a.type === 'pick');
    const shown = p ? { ...node, op: node.op === 'until' ? 'until' : MENUS[p.menu][0][1] } : node;
    return { cat: s.cat, text: `從【${CATS[s.cat]}】拿「${label(shown)}」，${where}` };
  };
  // 拿對積木但選單不對
  const wrongPick = (m, t) => {
    const p = SPEC[t.op]?.args.find((a) => a.type === 'pick');
    return p && m.op !== t.op && SPEC[m.op]?.type === SPEC[t.op].type ? { id: m.id, text: `把「${label(m)}」的選單改成「${MENUS[p.menu].find((x) => x[1] === t.op)[0]}」` } : null;
  };
  const cmpExpr = (m, t, owner, nth) => {
    const slot = nth ? `「${label(owner)}」的第 ${nth} 個空格` : `「${label(owner)}」的空格`;
    if (t.op === 'lit') {
      if (m.op !== 'lit') return { id: m.id, text: `把${slot}裡的「${label(m)}」拿走，改成 ${t.v}` };
      return m.v === t.v ? null : { id: owner.id, text: `把${slot}改成 ${t.v}` };
    }
    return m.op !== t.op ? wrongPick(m, t) ?? take(t, `放進${slot}`) : cmpNode(m, t);
  };
  const cmpNode = (m, t) => {
    const args = SPEC[t.op].args;
    // 先看選單，變數或功能選對了再看格子
    for (const a of args) if (a.name && !isInput(a) && !isBody(a) && m[a.name] !== t[a.name]) {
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
      const wrong = ml[i] && wrongPick(ml[i], tl[i]);
      if (wrong) return wrong;
      if (!ml[i] || ml[i].op !== tl[i].op) return take(tl[i], i ? `接在「${label(tl[i - 1])}」下面` : firstWhere);
      const r = cmpNode(ml[i], tl[i]);
      if (r) return r;
    }
    return ml.length > tl.length ? { id: ml[tl.length].id, text: `「${label(ml[tl.length])}」是多的，拖回左邊積木區丟掉` } : null;
  };
  return cmpList(mine, target.main, '接在「當綠旗被點擊」下面');
}
