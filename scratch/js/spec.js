// 積木規格：每個語法樹節點（op）對應哪一個官方 Scratch 積木（type）、哪些輸入欄位（slot）。
// 積木上的文字一律取自官方 scratch-blocks 的繁體中文翻譯（msg 是翻譯代號），這裡不自己寫。
// 參數型別：num/text 可放積木的格子、bool 條件格、var 變數、list 清單、menu 下拉選單、body 內層積木
export const CATS = {
  looks: 'CATEGORY_LOOKS', events: 'CATEGORY_EVENTS', control: 'CATEGORY_CONTROL', sensing: 'CATEGORY_SENSING',
  operators: 'CATEGORY_OPERATORS', variables: 'CATEGORY_VARIABLES', myBlocks: 'CATEGORY_MYBLOCKS',
};
const inp = (type, shadow) => (name, slot, def = '') => ({ name, slot, type, shadow, def });
const n = inp('num', 'math_number'), whole = inp('num', 'math_whole_number'), pos = inp('num', 'math_positive_number'), int = inp('num', 'math_integer');
const t = inp('text', 'text');
const b = (name, slot) => ({ name, slot, type: 'bool' });
const V = { name: 'V', slot: 'VARIABLE', type: 'var' };
const L = { name: 'L', slot: 'LIST', type: 'list' };
const DO = { name: 'DO', slot: 'SUBSTACK', type: 'body' }, ELSE = { name: 'ELSE', slot: 'SUBSTACK2', type: 'body' };
const menu = (name, slot, def, options) => ({ name, slot, type: 'menu', def, options });
const s = (cat, type, msg, args = [], shape = 'stmt') => ({ cat, type, msg, args, shape });
const two = (type, msg, A = 'NUM1', B = 'NUM2') => s('operators', type, msg, [n('A', A), n('B', B)], 'value');
const cmp = (type, msg) => s('operators', type, msg, [t('A', 'OPERAND1'), t('B', 'OPERAND2', '50')], 'bool');

export const SPEC = {
  sayfor: s('looks', 'looks_sayforsecs', 'LOOKS_SAYFORSECS', [t('A', 'MESSAGE', '@LOOKS_HELLO'), n('N', 'SECS', 2)]),
  say: s('looks', 'looks_say', 'LOOKS_SAY', [t('A', 'MESSAGE', '@LOOKS_HELLO')]),
  thinkfor: s('looks', 'looks_thinkforsecs', 'LOOKS_THINKFORSECS', [t('A', 'MESSAGE', '@LOOKS_HMM'), n('N', 'SECS', 2)]),
  think: s('looks', 'looks_think', 'LOOKS_THINK', [t('A', 'MESSAGE', '@LOOKS_HMM')]),

  wait: s('control', 'control_wait', 'CONTROL_WAIT', [pos('N', 'DURATION', 1)]),
  repeat: s('control', 'control_repeat', 'CONTROL_REPEAT', [whole('N', 'TIMES', 10), DO]),
  forever: s('control', 'control_forever', 'CONTROL_FOREVER', [DO], 'end'),
  if: s('control', 'control_if', 'CONTROL_IF', [b('C', 'CONDITION'), DO]),
  ifelse: s('control', 'control_if_else', 'CONTROL_IF', [b('C', 'CONDITION'), DO, ELSE]),
  waituntil: s('control', 'control_wait_until', 'CONTROL_WAITUNTIL', [b('C', 'CONDITION')]),
  until: s('control', 'control_repeat_until', 'CONTROL_REPEATUNTIL', [b('C', 'CONDITION'), DO]),
  stop: s('control', 'control_stop', 'CONTROL_STOP', [menu('M', 'STOP_OPTION', 'all', { all: 'CONTROL_STOP_ALL', 'this script': 'CONTROL_STOP_THIS', 'other scripts in sprite': 'CONTROL_STOP_OTHER' })], 'end'),

  ask: s('sensing', 'sensing_askandwait', 'SENSING_ASKANDWAIT', [t('A', 'QUESTION', '@SENSING_ASK_TEXT')]),
  answer: s('sensing', 'sensing_answer', 'SENSING_ANSWER', [], 'value'),
  timer: s('sensing', 'sensing_timer', 'SENSING_TIMER', [], 'value'),
  resettimer: s('sensing', 'sensing_resettimer', 'SENSING_RESETTIMER'),
  current: s('sensing', 'sensing_current', 'SENSING_CURRENT', [menu('M', 'CURRENTMENU', 'YEAR', Object.fromEntries(['YEAR', 'MONTH', 'DATE', 'DAYOFWEEK', 'HOUR', 'MINUTE', 'SECOND'].map((k) => [k, 'SENSING_CURRENT_' + k])))], 'value'),
  days2000: s('sensing', 'sensing_dayssince2000', 'SENSING_DAYSSINCE2000', [], 'value'),
  username: s('sensing', 'sensing_username', 'SENSING_USERNAME', [], 'value'),

  add: two('operator_add', 'OPERATORS_ADD'),
  sub: two('operator_subtract', 'OPERATORS_SUBTRACT'),
  mul: two('operator_multiply', 'OPERATORS_MULTIPLY'),
  div: two('operator_divide', 'OPERATORS_DIVIDE'),
  random: s('operators', 'operator_random', 'OPERATORS_RANDOM', [n('A', 'FROM', 1), n('B', 'TO', 10)], 'value'),
  gt: cmp('operator_gt', 'OPERATORS_GT'),
  lt: cmp('operator_lt', 'OPERATORS_LT'),
  eq: cmp('operator_equals', 'OPERATORS_EQUALS'),
  and: s('operators', 'operator_and', 'OPERATORS_AND', [b('A', 'OPERAND1'), b('B', 'OPERAND2')], 'bool'),
  or: s('operators', 'operator_or', 'OPERATORS_OR', [b('A', 'OPERAND1'), b('B', 'OPERAND2')], 'bool'),
  not: s('operators', 'operator_not', 'OPERATORS_NOT', [b('A', 'OPERAND')], 'bool'),
  join: s('operators', 'operator_join', 'OPERATORS_JOIN', [t('A', 'STRING1', '@OPERATORS_JOIN_APPLE '), t('B', 'STRING2', '@OPERATORS_JOIN_BANANA')], 'value'),
  letter: s('operators', 'operator_letter_of', 'OPERATORS_LETTEROF', [whole('I', 'LETTER', 1), t('A', 'STRING', '@OPERATORS_JOIN_APPLE')], 'value'),
  length: s('operators', 'operator_length', 'OPERATORS_LENGTH', [t('A', 'STRING', '@OPERATORS_JOIN_APPLE')], 'value'),
  contains: s('operators', 'operator_contains', 'OPERATORS_CONTAINS', [t('A', 'STRING1', '@OPERATORS_JOIN_APPLE'), t('B', 'STRING2', '@OPERATORS_LETTEROF_APPLE')], 'bool'),
  mod: two('operator_mod', 'OPERATORS_MOD'),
  round: s('operators', 'operator_round', 'OPERATORS_ROUND', [n('A', 'NUM')], 'value'),
  math: s('operators', 'operator_mathop', 'OPERATORS_MATHOP', [menu('M', 'OPERATOR', 'abs', { abs: 'OPERATORS_MATHOP_ABS', floor: 'OPERATORS_MATHOP_FLOOR', ceiling: 'OPERATORS_MATHOP_CEILING', sqrt: 'OPERATORS_MATHOP_SQRT', sin: 'OPERATORS_MATHOP_SIN', cos: 'OPERATORS_MATHOP_COS', tan: 'OPERATORS_MATHOP_TAN', asin: 'OPERATORS_MATHOP_ASIN', acos: 'OPERATORS_MATHOP_ACOS', atan: 'OPERATORS_MATHOP_ATAN', ln: 'OPERATORS_MATHOP_LN', log: 'OPERATORS_MATHOP_LOG', 'e ^': 'OPERATORS_MATHOP_EEXP', '10 ^': 'OPERATORS_MATHOP_10EXP' }), n('A', 'NUM')], 'value'),

  // 變數與清單的工具箱內容由官方套件產生
  var: s('variables', 'data_variable', '%1', [V], 'value'),
  set: s('variables', 'data_setvariableto', 'DATA_SETVARIABLETO', [V, t('A', 'VALUE', 0)]),
  change: s('variables', 'data_changevariableby', 'DATA_CHANGEVARIABLEBY', [V, n('A', 'VALUE', 1)]),
  show: s('variables', 'data_showvariable', 'DATA_SHOWVARIABLE', [V]),
  hide: s('variables', 'data_hidevariable', 'DATA_HIDEVARIABLE', [V]),
  lvalue: s('variables', 'data_listcontents', '%1', [L], 'value'),
  ladd: s('variables', 'data_addtolist', 'DATA_ADDTOLIST', [t('A', 'ITEM', 'thing'), L]),
  ldel: s('variables', 'data_deleteoflist', 'DATA_DELETEOFLIST', [int('I', 'INDEX', 1), L]),
  lclear: s('variables', 'data_deletealloflist', 'DATA_DELETEALLOFLIST', [L]),
  lins: s('variables', 'data_insertatlist', 'DATA_INSERTATLIST', [t('A', 'ITEM', 'thing'), int('I', 'INDEX', 1), L]),
  lset: s('variables', 'data_replaceitemoflist', 'DATA_REPLACEITEMOFLIST', [int('I', 'INDEX', 1), L, t('A', 'ITEM', 'thing')]),
  item: s('variables', 'data_itemoflist', 'DATA_ITEMOFLIST', [int('I', 'INDEX', 1), L], 'value'),
  lindex: s('variables', 'data_itemnumoflist', 'DATA_ITEMNUMOFLIST', [t('A', 'ITEM', 'thing'), L], 'value'),
  llen: s('variables', 'data_lengthoflist', 'DATA_LENGTHOFLIST', [L], 'value'),
  lhas: s('variables', 'data_listcontainsitem', 'DATA_LISTCONTAINSITEM', [L, t('A', 'ITEM', 'thing')], 'bool'),
  lshow: s('variables', 'data_showlist', 'DATA_SHOWLIST', [L]),
  lhide: s('variables', 'data_hidelist', 'DATA_HIDELIST', [L]),

  // 函式積木裡的參數
  arg: s('myBlocks', 'argument_reporter_string_number', '', [], 'value'),
  argb: s('myBlocks', 'argument_reporter_boolean', '', [], 'bool'),
};

export const isInput = (a) => a.type === 'num' || a.type === 'text' || a.type === 'bool';
export const isBody = (a) => a.type === 'body';
