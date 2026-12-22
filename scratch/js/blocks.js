// Blockly 積木、工具箱，以及「積木 ⇄ 語法樹」互轉
import { SPEC, CATS, isInput, isBody, label } from './spec.js';
const B = window.Blockly;
const PRE = 'sp_';
const START = 'sp_start';

export function setup() {
  Object.assign(B.Msg, {
    PROCEDURES_DEFNORETURN_TITLE: '定義', PROCEDURES_DEFNORETURN_PROCEDURE: '我的積木',
    PROCEDURES_BEFORE_PARAMS: '參數：', PROCEDURES_CALL_BEFORE_PARAMS: '',
    PROCEDURES_MUTATORARG_TITLE: '參數', PROCEDURES_MUTATORCONTAINER_TITLE: '把參數放進來',
    PROCEDURES_DEFNORETURN_HELPURL: '', PROCEDURES_CALLNORETURN_HELPURL: '',
  });
  const styles = {};
  for (const [k, c] of Object.entries(CATS)) styles[k] = { colourPrimary: c.colour };
  styles.start = { colourPrimary: '#c99700', hat: 'cap' };
  styles.procedure_blocks = { colourPrimary: CATS.proc.colour };
  styles.variable_blocks = { colourPrimary: CATS.vars.colour };
  const defs = [
    { type: START, message0: '當 ▶ 執行', nextStatement: null, style: 'start' },
    { type: 'sp_lit_text', message0: '%1', args0: [{ type: 'field_input', name: 'T', text: '' }], output: null, colour: '#8a94a6' },
    { type: 'sp_lit_num', message0: '%1', args0: [{ type: 'field_number', name: 'T', value: 0 }], output: null, colour: '#8a94a6' },
  ];
  for (const [op, s] of Object.entries(SPEC)) {
    const d = { type: PRE + op, message0: s.msg, style: s.cat, inputsInline: true, args0: s.args.map((a) => {
      if (a.type === 'break') return { type: 'input_dummy' };
      if (a.type === 'body') return { type: 'input_statement', name: a.name };
      if (a.type === 'menu') return { type: 'field_dropdown', name: a.name, options: a.options };
      if (a.type === 'var') return { type: 'field_variable', name: a.name, variable: '變數', variableTypes: [''], defaultType: '' };
      if (a.type === 'list') return { type: 'field_variable', name: a.name, variable: '清單', variableTypes: ['list'], defaultType: 'list' };
      return { type: 'input_value', name: a.name, ...(a.type === 'bool' ? { check: 'Boolean' } : {}) };
    }) };
    if (s.shape === 'value') d.output = ['Number', 'String'];
    else if (s.shape === 'bool') d.output = 'Boolean';
    else { d.previousStatement = null; if (s.shape === 'stmt') d.nextStatement = null; }
    defs.push(d);
  }
  B.defineBlocksWithJsonArray(defs);
  return B.Theme.defineTheme('practice', {
    base: B.Themes.Zelos, blockStyles: styles,
    componentStyles: { workspaceBackgroundColour: '#ffffff', toolboxBackgroundColour: '#ffffff', toolboxForegroundColour: '#17263f', flyoutBackgroundColour: '#eef3f7', flyoutForegroundColour: '#17263f', flyoutOpacity: 1, scrollbarColour: '#9fb1c4' },
    fontStyle: { family: '"PingFang TC","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif', weight: '600', size: 12 },
  });
}

const shadow = (a, value = a.def) => a.type === 'num' && Number.isFinite(Number(value)) && String(value).trim() !== ''
  ? { type: 'sp_lit_num', fields: { T: Number(value) } } : { type: 'sp_lit_text', fields: { T: String(value) } };

function flyoutBlock(op) {
  const inputs = {};
  for (const a of SPEC[op].args) if (isInput(a) && a.type !== 'bool') inputs[a.name] = { shadow: shadow(a) };
  return { kind: 'block', type: PRE + op, inputs };
}
const ops = (cat) => Object.keys(SPEC).filter((k) => SPEC[k].cat === cat);

export function toolbox() {
  const cat = (k, extra) => ({ kind: 'category', name: CATS[k].name, colour: CATS[k].colour, toolboxitemid: k, ...extra });
  return { kind: 'categoryToolbox', contents: [
    ...['io', 'control', 'op'].map((k) => cat(k, { contents: ops(k).map(flyoutBlock) })),
    cat('vars', { custom: 'PV' }), cat('list', { custom: 'PL' }), cat('proc', { custom: 'PP' }),
  ] };
}
const varsOf = (ws, type) => ws.getVariableMap().getVariablesOfType(type);

export function registerFlyouts(ws, newVariable) {
  const make = (kind, type, text) => {
    ws.registerButtonCallback('new_' + kind, () => newVariable(type));
    return (w) => {
      const items = [{ kind: 'button', text, callbackkey: 'new_' + kind }];
      const all = varsOf(w, type);
      if (!all.length) return items;
      const field = (v) => ({ id: v.getId(), name: v.getName(), type });
      if (kind === 'vars') {
        for (const v of all) items.push({ kind: 'block', type: PRE + 'var', fields: { V: field(v) } });
        for (const op of ['set', 'change']) items.push({ ...flyoutBlock(op), fields: { V: field(all.at(-1)) } });
      } else for (const op of ops('list')) items.push({ ...flyoutBlock(op), fields: { L: field(all.at(-1)) } });
      return items;
    };
  };
  ws.registerToolboxCategoryCallback('PV', make('vars', '', '建立變數'));
  ws.registerToolboxCategoryCallback('PL', make('list', 'list', '建立清單'));
  ws.registerToolboxCategoryCallback('PP', (w) => [
    { kind: 'block', type: 'procedures_defnoreturn', fields: { NAME: B.Procedures.findLegalName('我的積木', w.newBlock ? { workspace: w, isInFlyout: false } : null) } },
    { kind: 'label', text: '按齒輪，把「參數」拖進右邊就能加參數' },
    ...w.getBlocksByType('procedures_defnoreturn').map((d) => {
      const [name, params] = d.getProcedureDef();
      return { kind: 'block', type: 'procedures_callnoreturn', inline: true, extraState: { name, params }, inputs: Object.fromEntries(params.map((_, i) => ['ARG' + i, { shadow: shadow({ type: 'text', def: '1' }) }])) };
    }),
    ...(w.getBlocksByType('procedures_defnoreturn').length ? [flyoutBlock('stop')] : []),
  ]);
}

// ---- 積木 → 語法樹 ----
export function toProgram(ws) {
  const text = (b) => ({ op: 'lit', v: String(b.getFieldValue('T')), id: b.id });
  const read = (b) => {
    if (b.type.startsWith('sp_lit')) return text(b);
    if (b.type === 'procedures_callnoreturn')
      return { op: 'call', id: b.id, name: b.getProcedureCall(), args: b.inputList.filter((x) => /^ARG\d/.test(x.name)).map((_, i) => { const c = b.getInputTargetBlock('ARG' + i); return c ? read(c) : { op: 'lit', v: '' }; }) };
    const op = b.type.slice(PRE.length), node = { op, id: b.id };
    for (const a of SPEC[op].args) {
      if (isBody(a)) node[a.name] = chain(b.getInputTargetBlock(a.name));
      else if (isInput(a)) { const c = b.getInputTargetBlock(a.name); node[a.name] = c ? read(c) : a.type === 'bool' ? { op: 'false' } : { op: 'lit', v: '' }; }
      else if (a.type === 'menu') node[a.name] = b.getFieldValue(a.name);
      else if (a.type !== 'break') node[a.name] = b.getField(a.name).getText();
    }
    return node;
  };
  const chain = (b) => { const out = []; for (; b; b = b.getNextBlock()) if (b.isEnabled()) out.push(read(b)); return out; };
  const start = ws.getBlocksByType(START)[0];
  return {
    main: chain(start?.getNextBlock() ?? null),
    procs: ws.getBlocksByType('procedures_defnoreturn').map((d) => ({ name: d.getProcedureDef()[0], params: d.getProcedureDef()[1], body: chain(d.getInputTargetBlock('STACK')) })),
  };
}

// ---- 語法樹 → Blockly JSON。limit：只顯示前幾個積木（參考解答逐步顯示） ----
export function toState(prog, limit = Infinity) {
  const vars = new Map();
  const vid = (name, type) => { const k = type + '/' + name; if (!vars.has(k)) vars.set(k, { name, id: 'v_' + k, type }); return vars.get(k).id; };
  let left = limit;
  const value = (e, a) => (e.op === 'lit' ? { shadow: shadow(a, e.v) } : { ...(a.type === 'bool' ? {} : { shadow: shadow(a) }), block: build(e) });
  function build(e) {
    if (e.op === 'call') {
      const params = prog.procs.find((p) => p.name === e.name).params;
      return { type: 'procedures_callnoreturn', inline: true, extraState: { name: e.name, params }, inputs: Object.fromEntries(e.args.map((x, i) => ['ARG' + i, value(x, { type: 'text', def: '' })])) };
    }
    const out = { type: PRE + e.op, fields: {}, inputs: {} };
    const bodies = [];
    for (const a of SPEC[e.op].args) {
      if (isBody(a)) bodies.push(a);
      else if (isInput(a)) { if (e[a.name].op !== 'false') out.inputs[a.name] = value(e[a.name], a); }
      else if (a.type === 'menu') out.fields[a.name] = e[a.name];
      else if (a.type !== 'break') out.fields[a.name] = { id: vid(e[a.name], a.type === 'list' ? 'list' : '') };
    }
    for (const a of bodies) { const c = chain(e[a.name]); if (c) out.inputs[a.name] = { block: c }; }
    return out;
  }
  function chain(list) {
    let first = null, last = null;
    for (const s of list) {
      if (left-- <= 0) break;
      const b = build(s);
      if (last) last.next = { block: b }; else first = b;
      last = b;
    }
    return first;
  }
  const blocks = [];
  let y = 24;
  for (const p of prog.procs) {
    p.params.forEach((x) => vid(x, ''));
    const body = chain(p.body);
    blocks.push({ type: 'procedures_defnoreturn', x: 24, y, fields: { NAME: p.name }, extraState: { params: p.params.map((x) => ({ name: x, id: vid(x, '') })) }, ...(body ? { inputs: { STACK: { block: body } } } : {}) });
    y += 420;
  }
  const main = chain(prog.main);
  blocks.push({ type: START, x: 24, y, deletable: false, ...(main ? { next: { block: main } } : {}) });
  return { blocks: { languageVersion: 0, blocks }, variables: [...vars.values()] };
}
export const EMPTY = { blocks: { languageVersion: 0, blocks: [{ type: START, x: 40, y: 40, deletable: false }] } };

export function countStatements(prog) {
  const c = (l) => l.reduce((n, s) => n + 1 + (s.op === 'call' ? 0 : SPEC[s.op].args.filter(isBody).reduce((m, a) => m + c(s[a.name]), 0)), 0);
  return c(prog.main) + prog.procs.reduce((n, p) => n + c(p.body), 0);
}

export function load(ws, state) {
  B.Events.disable();
  try {
    ws.clear(); B.serialization.workspaces.load(state, ws);
    if (!ws.getBlocksByType(START).length) B.serialization.blocks.append(EMPTY.blocks.blocks[0], ws);
    ws.getBlocksByType(START)[0].setDeletable(false);
  } finally { B.Events.enable(); }
  ws.clearUndo();
}
export const save = (ws) => B.serialization.workspaces.save(ws);

// ---- 操作指引：找出和示範解答第一個不同的地方 ----
export function nextStep(ws, target) {
  const mine = toProgram(ws).main;
  const hasVar = (name, type) => varsOf(ws, type).some((v) => v.getName() === name);
  const take = (node, where) => {
    const s = SPEC[node.op];
    for (const a of s.args) {
      if (a.type === 'var' && !hasVar(node.V, '')) return { cat: 'vars', text: `到【變數】按「建立變數」，取名「${node.V}」` };
      if (a.type === 'list' && !hasVar(node.L, 'list')) return { cat: 'list', text: `到【清單】按「建立清單」，取名「${node.L}」` };
    }
    return { cat: s.cat, text: `從【${CATS[s.cat].name}】拿「${label(node)}」，${where}` };
  };
  const cmpExpr = (m, t, owner, nth) => {
    const slot = nth ? `「${label(owner)}」的第 ${nth} 個空格` : `「${label(owner)}」的空格`;
    if (t.op === 'lit') {
      if (m.op !== 'lit') return { id: m.id, text: `把${slot}裡的「${label(m)}」拿走，改成 ${t.v}` };
      return m.v === t.v ? null : { id: owner.id, text: `把${slot}改成 ${t.v}` };
    }
    if (m.op !== t.op) return take(t, `放進${slot}`);
    return cmpNode(m, t);
  };
  const cmpNode = (m, t) => {
    const inputs = SPEC[t.op].args.filter(isInput);
    for (const a of SPEC[t.op].args) {
      let r = null;
      if (t.op === 'ask' && t.A.op === 'lit') continue; // 詢問的文字可以自己寫
      if (isInput(a)) r = cmpExpr(m[a.name], t[a.name], m, inputs.length > 1 ? inputs.indexOf(a) + 1 : 0);
      else if (isBody(a)) r = cmpList(m[a.name], t[a.name], `放進「${label(m)}」的${a.name === 'ELSE' ? '「否則」' : ''}裡面`);
      else if (a.type !== 'break' && m[a.name] !== t[a.name]) {
        if (a.type === 'var' && !hasVar(t.V, '')) return take(t, '');
        r = { id: m.id, text: `把「${label(m)}」的選單改成「${a.type === 'menu' ? a.options.find((o) => o[1] === t[a.name])[0] : t[a.name]}」` };
      }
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
    return ml.length > tl.length ? { id: ml[tl.length].id, text: `「${label(ml[tl.length])}」是多的，拖回左邊工具箱丟掉` } : null;
  };
  return cmpList(mine, target.main, '接在「當 ▶ 執行」下面');
}
