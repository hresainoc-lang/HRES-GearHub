// 積木規格：每個語法樹節點（op）對應哪一個官方 Scratch 積木（type）、哪些輸入欄位（slot）。
// 積木上的文字一律取自官方 scratch-blocks 的繁體中文翻譯（msg 是翻譯代號），這裡不自己寫。
// 參數型別：num/text 可放積木的格子、bool 條件格、var 變數、list 清單、menu 下拉選單、body 內層積木
export const CATS = { special: '專用', looks: '外觀', control: '控制', operators: '運算', variables: '變數', lists: '清單', myBlocks: '函式' };
// 比賽用積木的下拉選單：同一塊積木，選不同的項目就是不同的 op
export const MENUS = {
  loop: [['當', 'while'], ['直到', 'until']],
  flow: [['中斷循環', 'break'], ['繼續下一個循環', 'continue']],
  bool: [['真', 'true'], ['假', 'false']],
  compare: [['=', 'eq'], ['≠', 'ne'], ['<', 'lt'], ['≤', 'le'], ['>', 'gt'], ['≥', 'ge']],
  logic: [['且', 'and'], ['或', 'or']],
  arith: [['+', 'add'], ['-', 'sub'], ['*', 'mul'], ['/', 'div'], ['^', 'pow']],
};
const pick = (menu) => ({ slot: 'OP', type: 'pick', menu });
const inp = (type, shadow) => (name, slot, def = '') => ({ name, slot, type, shadow, def });
const n = inp('num', 'math_number'), whole = inp('num', 'math_whole_number'), pos = inp('num', 'math_positive_number'), int = inp('num', 'math_integer');
const t = inp('text', 'text');
const b = (name, slot) => ({ name, slot, type: 'bool' });
const V = { name: 'V', slot: 'VARIABLE', type: 'var' };
const L = { name: 'L', slot: 'LIST', type: 'list' };
const DO = { name: 'DO', slot: 'SUBSTACK', type: 'body' }, ELSE = { name: 'ELSE', slot: 'SUBSTACK2', type: 'body' };
const menu = (name, slot, def, options) => ({ name, slot, type: 'menu', def, options });
const s = (cat, type, msg, args = [], shape = 'stmt') => ({ cat, type, msg, args, shape });
const arith = () => s('operators', 'contest_arithmetic', '%1 %2 %3', [n('A', 'NUM1', 0), pick('arith'), n('B', 'NUM2', 0)], 'value');
const cmp = () => s('operators', 'contest_compare', '%1 %2 %3', [t('A', 'OPERAND1', 0), pick('compare'), t('B', 'OPERAND2', 0)], 'bool');
const logic = () => s('operators', 'contest_logic', '%1 %2 %3', [b('A', 'OPERAND1'), pick('logic'), b('B', 'OPERAND2')], 'bool');
const loop = () => s('control', 'contest_loop', '重複 %1 %2', [pick('loop'), b('C', 'CONDITION'), DO]);
const flow = () => s('control', 'contest_flow', '%1', [pick('flow')], 'end');

// 工具箱只放比賽用的積木；其他官方積木（等待、想著、停止…）留著規格，是為了讀得懂以前的存檔
export const SPEC = {
  sayfor: s('looks', 'looks_sayforsecs', 'LOOKS_SAYFORSECS', [t('A', 'MESSAGE', '@LOOKS_HELLO'), n('N', 'SECS', 2)]),
  say: s('special', 'looks_say', 'LOOKS_SAY', [t('A', 'MESSAGE')]),
  debug: s('looks', 'contest_debug', '輸出至訊息視窗 %1', [t('A', 'MESSAGE', 'abc')]),
  thinkfor: s('looks', 'looks_thinkforsecs', 'LOOKS_THINKFORSECS', [t('A', 'MESSAGE', '@LOOKS_HMM'), n('N', 'SECS', 2)]),
  think: s('looks', 'looks_think', 'LOOKS_THINK', [t('A', 'MESSAGE', '@LOOKS_HMM')]),

  wait: s('control', 'control_wait', 'CONTROL_WAIT', [pos('N', 'DURATION', 1)]),
  repeat: s('control', 'control_repeat', 'CONTROL_REPEAT', [whole('N', 'TIMES', 10), DO]),
  forever: s('control', 'control_forever', 'CONTROL_FOREVER', [DO], 'end'),
  if: s('control', 'control_if', 'CONTROL_IF', [b('C', 'CONDITION'), DO]),
  ifelse: s('control', 'control_if_else', 'CONTROL_IF', [b('C', 'CONDITION'), DO, ELSE]),
  waituntil: s('control', 'control_wait_until', 'CONTROL_WAITUNTIL', [b('C', 'CONDITION')]),
  while: loop(), until: loop(), break: flow(), continue: flow(),
  stop: s('control', 'control_stop', 'CONTROL_STOP', [menu('M', 'STOP_OPTION', 'all', { all: 'CONTROL_STOP_ALL', 'this script': 'CONTROL_STOP_THIS', 'other scripts in sprite': 'CONTROL_STOP_OTHER' })], 'end'),

  ask: s('special', 'sensing_askandwait', 'SENSING_ASKANDWAIT', [t('A', 'QUESTION')]),
  answer: s('special', 'contest_answer', 'SENSING_ANSWER', [], 'value'),
  timer: s('', 'sensing_timer', 'SENSING_TIMER', [], 'value'),
  resettimer: s('', 'sensing_resettimer', 'SENSING_RESETTIMER'),
  current: s('', 'sensing_current', 'SENSING_CURRENT', [menu('M', 'CURRENTMENU', 'YEAR', Object.fromEntries(['YEAR', 'MONTH', 'DATE', 'DAYOFWEEK', 'HOUR', 'MINUTE', 'SECOND'].map((k) => [k, 'SENSING_CURRENT_' + k])))], 'value'),
  days2000: s('', 'sensing_dayssince2000', 'SENSING_DAYSSINCE2000', [], 'value'),
  username: s('', 'sensing_username', 'SENSING_USERNAME', [], 'value'),

  add: arith(), sub: arith(), mul: arith(), div: arith(), pow: arith(),
  random: s('operators', 'operator_random', 'OPERATORS_RANDOM', [n('A', 'FROM', 1), n('B', 'TO', 10)], 'value'),
  eq: cmp(), ne: cmp(), lt: cmp(), le: cmp(), gt: cmp(), ge: cmp(),
  and: logic(), or: logic(),
  not: s('operators', 'operator_not', 'OPERATORS_NOT', [b('A', 'OPERAND')], 'bool'),
  join: s('operators', 'operator_join', 'OPERATORS_JOIN', [t('A', 'STRING1', 'abc'), t('B', 'STRING2', 'def')], 'value'),
  letter: s('operators', 'operator_letter_of', 'OPERATORS_LETTEROF', [whole('I', 'LETTER', 1), t('A', 'STRING', 'abc')], 'value'),
  length: s('operators', 'contest_length', '取得 %1 的長度', [t('A', 'STRING', 'abc')], 'value'),
  contains: s('operators', 'operator_contains', 'OPERATORS_CONTAINS', [t('A', 'STRING1', 'hello'), t('B', 'STRING2', 'el')], 'bool'),
  mod: s('operators', 'operator_mod', 'OPERATORS_MOD', [n('A', 'NUM1', 64), n('B', 'NUM2', 10)], 'value'),
  round: s('operators', 'operator_round', 'OPERATORS_ROUND', [n('A', 'NUM', 3.1)], 'value'),
  math: s('operators', 'operator_mathop', 'OPERATORS_MATHOP', [menu('M', 'OPERATOR', 'abs', { abs: 'OPERATORS_MATHOP_ABS', floor: 'OPERATORS_MATHOP_FLOOR', ceiling: 'OPERATORS_MATHOP_CEILING', sqrt: 'OPERATORS_MATHOP_SQRT', sin: 'OPERATORS_MATHOP_SIN', cos: 'OPERATORS_MATHOP_COS', tan: 'OPERATORS_MATHOP_TAN', asin: 'OPERATORS_MATHOP_ASIN', acos: 'OPERATORS_MATHOP_ACOS', atan: 'OPERATORS_MATHOP_ATAN', ln: 'OPERATORS_MATHOP_LN', log: 'OPERATORS_MATHOP_LOG', 'e ^': 'OPERATORS_MATHOP_EEXP', '10 ^': 'OPERATORS_MATHOP_10EXP' }), n('A', 'NUM', 9)], 'value'),

  bool: s('operators', 'contest_bool', '%1', [{ name: 'M', slot: 'OP', type: 'menu', def: 'true', options: { true: '真', false: '假' } }], 'bool'),

  // 變數與清單的工具箱內容由官方套件產生
  var: s('variables', 'data_variable', '%1', [V], 'value'),
  set: s('variables', 'data_setvariableto', 'DATA_SETVARIABLETO', [V, t('A', 'VALUE', 0)]),
  change: s('variables', 'data_changevariableby', 'DATA_CHANGEVARIABLEBY', [V, n('A', 'VALUE', 1)]),
  show: s('variables', 'data_showvariable', 'DATA_SHOWVARIABLE', [V]),
  hide: s('variables', 'data_hidevariable', 'DATA_HIDEVARIABLE', [V]),
  lvalue: s('lists', 'data_listcontents', '%1', [L], 'value'),
  ladd: s('lists', 'data_addtolist', 'DATA_ADDTOLIST', [t('A', 'ITEM', 'thing'), L]),
  ldel: s('lists', 'data_deleteoflist', 'DATA_DELETEOFLIST', [int('I', 'INDEX', 1), L]),
  lclear: s('lists', 'data_deletealloflist', 'DATA_DELETEALLOFLIST', [L]),
  lins: s('lists', 'data_insertatlist', 'DATA_INSERTATLIST', [t('A', 'ITEM', 'thing'), int('I', 'INDEX', 1), L]),
  lset: s('lists', 'data_replaceitemoflist', 'DATA_REPLACEITEMOFLIST', [int('I', 'INDEX', 1), L, t('A', 'ITEM', 'thing')]),
  item: s('lists', 'data_itemoflist', 'DATA_ITEMOFLIST', [int('I', 'INDEX', 1), L], 'value'),
  lindex: s('lists', 'data_itemnumoflist', 'DATA_ITEMNUMOFLIST', [t('A', 'ITEM', 'thing'), L], 'value'),
  llen: s('lists', 'data_lengthoflist', 'DATA_LENGTHOFLIST', [L], 'value'),
  lhas: s('lists', 'data_listcontainsitem', 'DATA_LISTCONTAINSITEM', [L, t('A', 'ITEM', 'thing')], 'bool'),
  lshow: s('lists', 'data_showlist', 'DATA_SHOWLIST', [L]),
  lhide: s('lists', 'data_hidelist', 'DATA_HIDELIST', [L]),

  // 函式裡的參數
  arg: s('myBlocks', 'argument_reporter_string_number', '', [], 'value'),
  argb: s('myBlocks', 'argument_reporter_boolean', '', [], 'bool'),
};

export const isInput = (a) => a.type === 'num' || a.type === 'text' || a.type === 'bool';
export const isBody = (a) => a.type === 'body';
// 積木型別＋選單項目 → op
const PICKED = new Set(Object.values(MENUS).flat().map((x) => x[1]).filter((op) => SPEC[op]));
export const opOf = (type, menuValue) => (PICKED.has(menuValue) && SPEC[menuValue].type === type ? menuValue : BY_TYPE.get(type));
const BY_TYPE = new Map(Object.entries(SPEC).filter(([op]) => !PICKED.has(op)).map(([op, x]) => [x.type, op]));
// 比賽積木取代的官方積木：[新型別, 選單項目]
export const REPLACED = {
  operator_add: ['contest_arithmetic', 'add'], operator_subtract: ['contest_arithmetic', 'sub'], operator_multiply: ['contest_arithmetic', 'mul'], operator_divide: ['contest_arithmetic', 'div'],
  operator_gt: ['contest_compare', 'gt'], operator_lt: ['contest_compare', 'lt'], operator_equals: ['contest_compare', 'eq'],
  operator_and: ['contest_logic', 'and'], operator_or: ['contest_logic', 'or'],
  control_repeat_until: ['contest_loop', 'until'], operator_length: ['contest_length'], sensing_answer: ['contest_answer'],
};
