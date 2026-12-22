// 舊版（2026 年 12 月 22 日以前）存的積木是另一種格式，讀到時轉成語法樹，再由 toXml 變成官方積木
import { SPEC, isInput, isBody } from './spec.js';
const MENU = { this: 'this script', ceil: 'ceiling' };
export function fromOldState(state) {
  const names = new Map((state.variables ?? []).map((v) => [v.id, v.name]));
  const code = new Map();
  const read = (b, params) => {
    if (b.type.startsWith('sp_lit')) return { op: 'lit', v: String(b.fields?.T ?? '') };
    const get = (slot) => { const i = b.inputs?.[slot], x = i?.block ?? i?.shadow; return x ? read(x, params) : null; };
    if (b.type === 'procedures_callnoreturn') {
      const { name, params: ps = [] } = b.extraState;
      return { op: 'call', name: code.get(name) ?? [name, ...ps.map(() => '%s')].join(' '), args: ps.map((_, i) => get('ARG' + i) ?? { op: 'lit', v: '' }) };
    }
    const op = b.type.replace(/^sp_/, ''), node = { op };
    if (!SPEC[op]) throw new Error(`舊積木無法轉換：${b.type}`);
    for (const a of SPEC[op].args) {
      if (a.type === 'pick') continue;
      if (isBody(a)) node[a.name] = chain(b.inputs?.[a.name]?.block, params);
      else if (isInput(a)) node[a.name] = get(a.name) ?? (a.type === 'bool' ? { op: 'false' } : { op: 'lit', v: '' });
      else { const f = b.fields[a.name]; node[a.name] = a.type === 'menu' ? MENU[f] ?? f : names.get(f.id) ?? f.name; }
    }
    return op === 'var' && params.includes(node.V) ? { op: 'arg', N: node.V } : node;
  };
  const chain = (b, params) => { const out = []; for (; b; b = b.next?.block) out.push(read(b, params)); return out; };
  const tops = state.blocks?.blocks ?? [], defs = tops.filter((b) => b.type === 'procedures_defnoreturn');
  const paramsOf = (d) => (d.extraState?.params ?? []).map((p) => p.name);
  for (const d of defs) code.set(d.fields.NAME, [d.fields.NAME, ...paramsOf(d).map(() => '%s')].join(' '));
  const isValue = (b) => ['value', 'bool'].includes(SPEC[b.type.replace(/^sp_/, '')]?.shape);
  return {
    main: chain(tops.find((b) => b.type === 'sp_start')?.next?.block, []),
    procs: defs.map((d) => ({ name: code.get(d.fields.NAME), params: paramsOf(d), body: chain(d.inputs?.STACK?.block, paramsOf(d)) })),
    loose: tops.filter((b) => b.type !== 'sp_start' && !defs.includes(b) && !b.type.startsWith('sp_lit')).map((b) => (isValue(b) ? read(b, []) : chain(b, []))),
  };
}
