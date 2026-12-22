// 積木規格：積木外觀、工具箱、執行引擎、Python 轉換都看這一份。
// 參數型別：num 數字格、text 文字格、bool 條件格、var 變數、list 清單、menu 下拉選單、body 內層積木
export const CATS = {
  io: { name: '輸入輸出', colour: '#8a5cf0' },
  control: { name: '控制', colour: '#d98200' },
  op: { name: '運算', colour: '#3a9e3a' },
  vars: { name: '變數', colour: '#e0701a' },
  list: { name: '清單', colour: '#d9502a' },
  proc: { name: '自訂積木', colour: '#e04f72' },
};
const n = (name, def = 0) => ({ name, type: 'num', def });
const t = (name, def = '') => ({ name, type: 'text', def });
const b = (name) => ({ name, type: 'bool' });
const V = { name: 'V', type: 'var' };
const L = { name: 'L', type: 'list' };
const BODY = { name: 'DO', type: 'body' };
const menu = (name, options) => ({ name, type: 'menu', options });

// shape：stmt 一般積木、end 下面不能再接、value 圓形積木、bool 六角形積木
export const SPEC = {
  say: { cat: 'io', shape: 'stmt', msg: '說出 %1', args: [t('A', '你好')] },
  ask: { cat: 'io', shape: 'stmt', msg: '詢問 %1 並等待', args: [t('A', '請輸入')] },
  answer: { cat: 'io', shape: 'value', msg: '詢問的答案', args: [] },

  repeat: { cat: 'control', shape: 'stmt', msg: '重複 %1 次 %2 %3', args: [n('N', 10), { type: 'break' }, BODY] },
  until: { cat: 'control', shape: 'stmt', msg: '重複直到 %1 %2 %3', args: [b('C'), { type: 'break' }, BODY] },
  forever: { cat: 'control', shape: 'end', msg: '重複無限次 %1 %2', args: [{ type: 'break' }, BODY] },
  if: { cat: 'control', shape: 'stmt', msg: '如果 %1 那麼 %2 %3', args: [b('C'), { type: 'break' }, BODY] },
  ifelse: { cat: 'control', shape: 'stmt', msg: '如果 %1 那麼 %2 %3 否則 %4 %5', args: [b('C'), { type: 'break' }, BODY, { type: 'break' }, { name: 'ELSE', type: 'body' }] },
  stop: { cat: 'control', shape: 'end', msg: '停止 %1', args: [menu('M', [['全部', 'all'], ['這個自訂積木', 'this']])] },

  add: { cat: 'op', shape: 'value', msg: '%1 + %2', args: [n('A'), n('B')] },
  sub: { cat: 'op', shape: 'value', msg: '%1 - %2', args: [n('A'), n('B')] },
  mul: { cat: 'op', shape: 'value', msg: '%1 × %2', args: [n('A'), n('B')] },
  div: { cat: 'op', shape: 'value', msg: '%1 ÷ %2', args: [n('A'), n('B', 1)] },
  mod: { cat: 'op', shape: 'value', msg: '%1 除以 %2 的餘數', args: [n('A'), n('B', 2)] },
  random: { cat: 'op', shape: 'value', msg: '從 %1 到 %2 隨機選一個數', args: [n('A', 1), n('B', 10)] },
  lt: { cat: 'op', shape: 'bool', msg: '%1 < %2', args: [t('A'), t('B', '50')] },
  eq: { cat: 'op', shape: 'bool', msg: '%1 = %2', args: [t('A'), t('B', '50')] },
  gt: { cat: 'op', shape: 'bool', msg: '%1 > %2', args: [t('A'), t('B', '50')] },
  and: { cat: 'op', shape: 'bool', msg: '%1 且 %2', args: [b('A'), b('B')] },
  or: { cat: 'op', shape: 'bool', msg: '%1 或 %2', args: [b('A'), b('B')] },
  not: { cat: 'op', shape: 'bool', msg: '%1 不成立', args: [b('A')] },
  join: { cat: 'op', shape: 'value', msg: '字串組合 %1 %2', args: [t('A', '蘋果'), t('B', '香蕉')] },
  letter: { cat: 'op', shape: 'value', msg: '字串 %2 的第 %1 個字', args: [n('I', 1), t('A', '蘋果')] },
  length: { cat: 'op', shape: 'value', msg: '字串 %1 的長度', args: [t('A', '蘋果')] },
  contains: { cat: 'op', shape: 'bool', msg: '字串 %1 包含 %2 ？', args: [t('A', '蘋果'), t('B', '果')] },
  round: { cat: 'op', shape: 'value', msg: '四捨五入 %1', args: [n('A')] },
  math: { cat: 'op', shape: 'value', msg: '%1 %2', args: [menu('M', [['無條件捨去', 'floor'], ['無條件進位', 'ceil'], ['絕對值', 'abs'], ['平方根', 'sqrt']]), n('A')] },

  var: { cat: 'vars', shape: 'value', msg: '%1', args: [V] },
  set: { cat: 'vars', shape: 'stmt', msg: '變數 %1 設為 %2', args: [V, t('A', '0')] },
  change: { cat: 'vars', shape: 'stmt', msg: '變數 %1 改變 %2', args: [V, n('A', 1)] },

  ladd: { cat: 'list', shape: 'stmt', msg: '添加 %1 到 %2', args: [t('A', '1'), L] },
  ldel: { cat: 'list', shape: 'stmt', msg: '刪除 %2 的第 %1 項', args: [n('I', 1), L] },
  lclear: { cat: 'list', shape: 'stmt', msg: '刪除 %1 的所有項目', args: [L] },
  lins: { cat: 'list', shape: 'stmt', msg: '插入 %1 到 %3 的第 %2 項', args: [t('A', '1'), n('I', 1), L] },
  lset: { cat: 'list', shape: 'stmt', msg: '替換 %2 的第 %1 項為 %3', args: [n('I', 1), L, t('A', '1')] },
  item: { cat: 'list', shape: 'value', msg: '%2 的第 %1 項', args: [n('I', 1), L] },
  lindex: { cat: 'list', shape: 'value', msg: '%1 在 %2 的第幾項', args: [t('A', '1'), L] },
  llen: { cat: 'list', shape: 'value', msg: '%1 的項目數', args: [L] },
  lhas: { cat: 'list', shape: 'bool', msg: '%2 包含 %1 ？', args: [t('A', '1'), L] },
};

export const isInput = (a) => a.type === 'num' || a.type === 'text' || a.type === 'bool';
export const isBody = (a) => a.type === 'body';

// 給提示文字用的積木名稱
export function label(node) {
  if (node.op === 'call') return `自訂積木 ${node.name}`;
  if (node.op === 'var') return `變數 ${node.V}`;
  const s = SPEC[node.op];
  return s.msg.replace(/%(\d)/g, (_, i) => {
    const a = s.args[i - 1];
    if (a.type === 'menu') return a.options.find((o) => o[1] === node[a.name])?.[0] ?? '';
    if (a.type === 'var' || a.type === 'list') return node[a.name] ?? '';
    if (a.type === 'break' || a.type === 'body') return '';
    return a.type === 'bool' ? '⬡' : '◯';
  }).replace(/\s+/g, ' ').trim();
}
