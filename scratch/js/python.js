// 積木語法樹 → Python（給學生對照用）。先推斷哪些變數、清單放的是數字，再決定哪裡要加 int()。
import { SPEC, isInput, isBody } from './spec.js';

const NUM_OPS = new Set(['add', 'sub', 'mul', 'div', 'pow', 'mod', 'random', 'round', 'math', 'length', 'llen', 'lindex', 'timer', 'current', 'days2000']);
const BOOL_OPS = new Set(['lt', 'eq', 'gt', 'ne', 'le', 'ge', 'bool', 'and', 'or', 'not', 'contains', 'lhas', 'false', 'argb']);
const KEYWORDS = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield print input int str len range round abs math random answer'.split(' '));
const isNumText = (v) => String(v).trim() !== '' && !Number.isNaN(Number(v));

// 函式名稱「畫 %s 顆星」→ 畫_顆星
const pyName = (code) => code.replace(/%[sbn]/g, ' ').trim().replace(/\s+/g, '_') || '函式';

export function toPython(prog) {
  const names = new Map();
  const id = (kind, name) => {
    const key = kind + name;
    if (!names.has(key)) {
      let s = name.normalize('NFKC').replace(/[^\p{L}\p{N}_]/gu, '_');
      if (!s || /^\p{N}/u.test(s)) s = '_' + s;
      while (KEYWORDS.has(s) || [...names.values()].includes(s)) s += '_';
      names.set(key, s);
    }
    return names.get(key);
  };
  const imports = new Set();

  // ---- 型別推斷 ----
  const facts = new Map(); // key -> {assigned:[expr], used:boolean}
  const fact = (k) => { if (!facts.has(k)) facts.set(k, { assigned: [], used: false }); return facts.get(k); };
  const keyOf = (e) => e.op === 'var' ? 'v:' + e.V : e.op === 'item' ? 'l:' + e.L : e.op === 'arg' ? 'a:' + e.N : null;
  const use = (e) => { const k = keyOf(e); if (k) fact(k).used = true; };
  const visit = (e) => {
    const s = SPEC[e.op];
    if (e.op === 'call') {
      const p = prog.procs.find((x) => x.name === e.name);
      e.args.forEach((a, i) => { visit(a); if (p?.params[i]) fact('a:' + p.params[i]).assigned.push(a); });
    }
    if (!s) return;
    if (e.op === 'set') fact('v:' + e.V).assigned.push(e.A);
    if (e.op === 'change') fact('v:' + e.V).used = true;
    if (['ladd', 'lins', 'lset'].includes(e.op)) fact('l:' + e.L).assigned.push(e.A);
    if (['lt', 'gt', 'le', 'ge'].includes(e.op)) { use(e.A); use(e.B); }
    for (const a of s.args) {
      if (isInput(a)) { if (a.type === 'num') use(e[a.name]); visit(e[a.name]); }
      if (isBody(a)) e[a.name].forEach(visit);
    }
  };
  prog.main.forEach(visit); prog.procs.forEach((p) => p.body.forEach(visit));
  const numeric = new Set();
  const type = (e) => {
    if (e.op === 'lit') return isNumText(e.v) ? 'num' : 'str';
    if (NUM_OPS.has(e.op)) return 'num';
    if (BOOL_OPS.has(e.op)) return 'bool';
    if (e.op === 'join' || e.op === 'lvalue' || e.op === 'username') return 'str';
    const k = keyOf(e);
    return k && numeric.has(k) ? 'num' : 'any';
  };
  for (let changed = true; changed;) {
    changed = false;
    // 數字變數的來源也會被當成數字：max 設為 清單第 i 項
    for (const [k, f] of facts) if (f.used) for (const a of f.assigned) { const s = keyOf(a); if (s && !fact(s).used) { fact(s).used = true; changed = true; } }
    for (const [k, f] of facts) {
      if (numeric.has(k)) continue;
      const ts = f.assigned.map(type);
      if (!ts.includes('str') && !ts.includes('bool') && (f.used || (ts.length && ts.every((x) => x === 'num')))) { numeric.add(k); changed = true; }
    }
  }

  // 程式裡用到小數就改用 float()
  const CONV = /"v":"-?\d*\.\d+"/.test(JSON.stringify(prog)) ? 'float' : 'int';

  // ---- 產生程式碼；每個運算式回傳 [文字, 優先順序] ----
  const q = (v) => JSON.stringify(String(v));
  const wrap = ([c, p], min) => (p < min ? `(${c})` : c);
  const asNum = (e) => {
    if (e.op === 'lit') return [isNumText(e.v) ? String(Number(e.v)) : '0', Number(e.v) < 0 ? 6 : 9];
    return type(e) === 'num' ? expr(e) : [`${CONV}(${expr(e)[0]})`, 9];
  };
  const asStr = (e) => e.op === 'lit' ? [q(e.v), 9] : type(e) === 'str' || e.op === 'answer' || e.op === 'letter' ? expr(e) : [`str(${expr(e)[0]})`, 9];
  const raw = (e) => (e.op === 'lit' && type(e) === 'num' ? asNum(e) : expr(e));
  const idx = (e) => {
    if (e.op === 'lit' && e.v === 'last') return '-1';
    if (e.op === 'lit') return String(Math.floor(Number(e.v) || 0) - 1);
    if (e.op === 'add' && e.B.op === 'lit' && Number(e.B.v) === 1) return asNum(e.A)[0];
    return `${wrap(asNum(e), 5)} - 1`;
  };
  const bin = (e, sym, p, f = asNum) => [`${wrap(f(e.A), p)} ${sym} ${wrap(f(e.B), p + 1)}`, p];
  const cmp = (e, sym) => {
    if (e.op !== 'eq' && e.op !== 'ne') return bin(e, sym, 4);
    const ta = type(e.A), tb = type(e.B);
    return bin(e, sym, 4, ta === 'num' || tb === 'num' ? (ta === 'str' || tb === 'str' ? asStr : asNum) : raw);
  };
  function expr(e) {
    switch (e.op) {
      case 'lit': return [q(e.v), 9];
      case 'bool': return [e.M === 'true' ? 'True' : 'False', 9];
      case 'false': return ['False', 9];
      case 'answer': return ['answer', 9];
      case 'var': return [id('v:', e.V), 9];
      case 'arg': case 'argb': return [id('a:', e.N), 9];
      case 'timer': imports.add('time'); return ['time.perf_counter()', 9];
      case 'current': imports.add('datetime'); return [`datetime.datetime.now().${{ YEAR: 'year', MONTH: 'month', DATE: 'day', DAYOFWEEK: 'isoweekday() % 7 + 1', HOUR: 'hour', MINUTE: 'minute', SECOND: 'second' }[e.M]}`, e.M === 'DAYOFWEEK' ? 5 : 9];
      case 'days2000': imports.add('datetime'); return ['(datetime.datetime.now() - datetime.datetime(2000, 1, 1)).total_seconds() / 86400', 6];
      case 'username': return [q('使用者'), 9];
      case 'lvalue': return [`" ".join(map(str, ${id('l:', e.L)}))`, 9];
      case 'add': return bin(e, '+', 5);
      case 'sub': return bin(e, '-', 5);
      case 'mul': return bin(e, '*', 6);
      case 'div': return bin(e, '/', 6);
      case 'pow': return [`${wrap(asNum(e.A), 8)} ** ${wrap(asNum(e.B), 7)}`, 7];
      case 'mod': return bin(e, '%', 6);
      case 'random': imports.add('random'); return [`random.randint(${asNum(e.A)[0]}, ${asNum(e.B)[0]})`, 9];
      case 'lt': return cmp(e, '<');
      case 'gt': return cmp(e, '>');
      case 'eq': return cmp(e, '==');
      case 'ne': return cmp(e, '!=');
      case 'le': return cmp(e, '<=');
      case 'ge': return cmp(e, '>=');
      case 'and': return [`${wrap(expr(e.A), 2)} and ${wrap(expr(e.B), 2)}`, 2];
      case 'or': return [`${wrap(expr(e.A), 1)} or ${wrap(expr(e.B), 1)}`, 1];
      case 'not': return negate(e.A);
      case 'join': return [`${wrap(asStr(e.A), 5)} + ${wrap(asStr(e.B), 5)}`, 5];
      case 'letter': return [`${wrap(asStr(e.A), 9)}[${idx(e.I)}]`, 9];
      case 'length': return [`len(${asStr(e.A)[0]})`, 9];
      case 'contains': return [`${wrap(asStr(e.B), 5)} in ${wrap(asStr(e.A), 5)}`, 4];
      case 'round': imports.add('math'); return [`math.floor(${wrap(asNum(e.A), 5)} + 0.5)`, 9];
      case 'math':
        if (e.M === 'floor' && e.A.op === 'div') return bin(e.A, '//', 6);
        if (e.M === 'abs') return [`abs(${asNum(e.A)[0]})`, 9];
        if (e.M === 'e ^') { imports.add('math'); return [`math.exp(${asNum(e.A)[0]})`, 9]; }
        if (e.M === '10 ^') return [`10 ** ${wrap(asNum(e.A), 9)}`, 7];
        imports.add('math');
        if (['sin', 'cos', 'tan'].includes(e.M)) return [`math.${e.M}(math.radians(${asNum(e.A)[0]}))`, 9];
        if (['asin', 'acos', 'atan'].includes(e.M)) return [`math.degrees(math.${e.M}(${asNum(e.A)[0]}))`, 9];
        return [`math.${{ ceiling: 'ceil', ln: 'log', log: 'log10' }[e.M] ?? e.M}(${asNum(e.A)[0]})`, 9];
      case 'item': return [`${id('l:', e.L)}[${idx(e.I)}]`, 9];
      case 'llen': return [`len(${id('l:', e.L)})`, 9];
      case 'lindex': { const l = id('l:', e.L), v = forList(e)[0]; return [`(${l}.index(${v}) + 1 if ${v} in ${l} else 0)`, 9]; }
      case 'lhas': return [`${wrap(forList(e), 5)} in ${id('l:', e.L)}`, 4];
    }
    return ['None', 9];
  }
  const forList = (e) => (numeric.has('l:' + e.L) ? asNum(e.A) : e.A.op === 'answer' ? expr(e.A) : asStr(e.A));
  function negate(e) {
    if (e.op === 'lt') return cmp(e, '>=');
    if (e.op === 'gt') return cmp(e, '<=');
    if (e.op === 'eq') return cmp(e, '!=');
    if (e.op === 'ne') return cmp(e, '==');
    if (e.op === 'le') return cmp(e, '>');
    if (e.op === 'ge') return cmp(e, '<');
    if (e.op === 'not') return expr(e.A);
    if (e.op === 'false') return ['True', 9];
    return [`not ${wrap(expr(e), 4)}`, 3];
  }

  const lines = [];
  const emit = (d, s) => lines.push('    '.repeat(d) + s);
  const block = (list, d) => { if (!list.length) emit(d, 'pass'); list.forEach((s) => stmt(s, d)); };
  function stmt(s, d) {
    const l = s.L !== undefined ? id('l:', s.L) : '';
    const v = s.V !== undefined ? id('v:', s.V) : '';
    switch (s.op) {
      case 'debug': return emit(d, `print(${raw(s.A)[0]})  # 輸出至訊息視窗，評分時不算`);
      case 'break': return emit(d, 'break');
      case 'continue': return emit(d, 'continue');
      case 'while': emit(d, `while ${expr(s.C)[0]}:`); return block(s.DO, d + 1);
      case 'think': case 'thinkfor': emit(d, `# 想著：${String(raw(s.A)[0]).replace(/\n/g, ' ')}`); return emit(d, 'pass');
      case 'wait': imports.add('time'); return emit(d, `time.sleep(${asNum(s.N)[0]})`);
      case 'waituntil': emit(d, `while ${negate(s.C)[0]}:`); return emit(d + 1, 'pass');
      case 'resettimer': return emit(d, 'pass  # 計時器重置');
      case 'show': case 'hide': case 'lshow': case 'lhide': return emit(d, 'pass  # 顯示或隱藏，Python 不需要');
      case 'sayfor': imports.add('time'); emit(d, `print(${raw(s.A)[0]})`); return emit(d, `time.sleep(${asNum(s.N)[0]})`);
      case 'say': return emit(d, `print(${raw(s.A)[0]})`);
      case 'ask': return emit(d, `answer = input(${s.A.op === 'lit' && s.A.v === '' ? '' : asStr(s.A)[0]})`);
      case 'set': return emit(d, `${v} = ${(numeric.has('v:' + s.V) ? asNum(s.A) : expr(s.A))[0]}`);
      case 'change':
        return emit(d, `${v} ${s.A.op === 'lit' && Number(s.A.v) < 0 ? `-= ${-Number(s.A.v)}` : `+= ${asNum(s.A)[0]}`}`);
      case 'if': emit(d, `if ${expr(s.C)[0]}:`); return block(s.DO, d + 1);
      case 'ifelse': emit(d, `if ${expr(s.C)[0]}:`); block(s.DO, d + 1); emit(d, 'else:'); return block(s.ELSE, d + 1);
      case 'repeat': emit(d, `for _ in range(${asNum(s.N)[0]}):`); return block(s.DO, d + 1);
      case 'until': emit(d, `while ${negate(s.C)[0]}:`); return block(s.DO, d + 1);
      case 'forever': emit(d, 'while True:'); return block(s.DO, d + 1);
      case 'stop': return emit(d, s.M === 'other scripts in sprite' ? 'pass  # 只有一個程式，沒有其它程式要停' : s.M === 'this script' && inProc ? 'return' : 'raise SystemExit');
      case 'ladd': return emit(d, `${l}.append(${forList(s)[0]})`);
      case 'lins': return emit(d, `${l}.insert(${idx(s.I)}, ${forList(s)[0]})`);
      case 'lset': return emit(d, `${l}[${idx(s.I)}] = ${forList(s)[0]}`);
      case 'ldel': return emit(d, `del ${l}[${idx(s.I)}]`);
      case 'lclear': return emit(d, `${l}.clear()`);
      case 'call': return emit(d, `${id('p:', pyName(s.name))}(${s.args.map((a, i) => { const p = prog.procs.find((x) => x.name === s.name)?.params[i]; return (p && numeric.has('a:' + p) ? asNum(a) : expr(a))[0]; }).join(', ')})`);
    }
  }
  let inProc = false;
  // 收集用到的變數與清單，先給初始值
  const vars = new Set(), lists = new Set();
  const collect = (e, written) => {
    if (e.op === 'set' || e.op === 'change') written?.add(e.V);
    if (e.V !== undefined) vars.add(e.V);
    if (e.L !== undefined) lists.add(e.L);
    for (const x of Object.values(e)) (Array.isArray(x) ? x : [x]).forEach((c) => c && typeof c === 'object' && collect(c, written));
  };
  prog.procs.forEach((p) => p.body.forEach((s) => collect(s)));
  prog.main.forEach((s) => collect(s));
  // 主程式一開始就「設為」的變數，不必另外給初始值
  const early = new Set(); for (const s of prog.main) { if (s.op === 'set') early.add(s.V); else if (s.op !== 'ask') break; }
  for (const p of prog.procs) {
    const w = new Set(); p.body.forEach((s) => collect(s, w));
    const g = [...w].map((x) => id('v:', x));
    const uses = JSON.stringify(p.body).includes('"op":"ask"');
    if (uses) g.push('answer');
    emit(0, `def ${id('p:', pyName(p.name))}(${p.params.map((x) => id('a:', x)).join(', ')}):`);
    if (g.length) emit(1, `global ${g.join(', ')}`);
    inProc = true; block(p.body, 1); inProc = false; emit(0, '');
  }
  for (const x of lists) emit(0, `${id('l:', x)} = []`);
  for (const x of vars) if (!early.has(x)) emit(0, `${id('v:', x)} = 0`);
  prog.main.forEach((s) => stmt(s, 0));
  const head = [...imports].map((m) => `import ${m}`);
  return [...head, ...(head.length ? [''] : []), ...lines].join('\n') + '\n';
}
