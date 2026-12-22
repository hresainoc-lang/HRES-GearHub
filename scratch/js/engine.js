// 執行引擎：直接走訪積木語法樹，不使用 eval。值的規則比照 Scratch（文字與數字自動轉換）。
export const LIMITS = { steps: 400000, ms: 3000, text: 100000, list: 20000, lines: 2000, depth: 400 };
export class RunError extends Error {}
class Jump { constructor(next) { this.next = next; } } // 中斷循環、繼續下一個循環
class Stop { constructor(all) { this.all = all; } }

const OUTSIDE = '「中斷循環」和「繼續下一個循環」要放在「重複」裡面。';
const isBlank = (v) => typeof v === 'string' && v.trim() === '';
export function num(v) {
  const x = typeof v === 'number' ? v : Number(v);
  return Number.isNaN(x) ? 0 : x;
}
export const str = (v) => String(v);
export function compare(a, b) {
  const x = isBlank(a) ? NaN : Number(a), y = isBlank(b) ? NaN : Number(b);
  if (Number.isNaN(x) || Number.isNaN(y)) {
    const s = str(a).toLowerCase(), t = str(b).toLowerCase();
    return s < t ? -1 : s > t ? 1 : 0;
  }
  return x === y ? 0 : x - y;
}
const RAD = Math.PI / 180, fix = (x) => parseFloat(x.toFixed(10));
const MATH = {
  abs: Math.abs, floor: Math.floor, ceiling: Math.ceil, sqrt: Math.sqrt,
  sin: (x) => fix(Math.sin(x * RAD)), cos: (x) => fix(Math.cos(x * RAD)),
  tan: (x) => { const a = x % 360; return a === -270 || a === 90 ? Infinity : a === -90 || a === 270 ? -Infinity : fix(Math.tan(x * RAD)); },
  asin: (x) => Math.asin(x) / RAD, acos: (x) => Math.acos(x) / RAD, atan: (x) => Math.atan(x) / RAD,
  ln: Math.log, log: (x) => Math.log(x) / Math.LN10, 'e ^': Math.exp, '10 ^': (x) => 10 ** x,
};
const CURRENT = { YEAR: (d) => d.getFullYear(), MONTH: (d) => d.getMonth() + 1, DATE: (d) => d.getDate(), DAYOFWEEK: (d) => d.getDay() + 1, HOUR: (d) => d.getHours(), MINUTE: (d) => d.getMinutes(), SECOND: (d) => d.getSeconds() };
// 清單位置：數字，或官方支援的 last、random、any、all；超出範圍回傳 0
function listIndex(v, length, all = false) {
  if (typeof v === 'string') {
    if (v === 'all') return all ? 'all' : 0;
    if (v === 'last') return length;
    if (v === 'random' || v === 'any') return length ? 1 + Math.floor(Math.random() * length) : 0;
  }
  const i = Math.floor(num(v));
  return i >= 1 && i <= length ? i : 0;
}
export const tokens = (text) => text.split(/\s+/).filter(Boolean);

export class Machine {
  // interactive：輸入讀完時暫停等使用者輸入；否則給空白
  constructor(program, input = [], { interactive = false, username = '' } = {}) {
    Object.assign(this, { program, input, interactive, username });
    this.pos = 0; this.vars = new Map(); this.lists = new Map();
    this.answer = ''; this.output = []; this.frames = []; this.steps = 0; this.missing = 0;
    this.hidden = new Set(); this.messages = []; this.thought = ''; this.waited = 0; this.timerStart = this.now();
    this.procs = new Map(program.procs.map((p) => [p.name, p]));
    this.deadline = interactive ? Infinity : Date.now() + LIMITS.ms;
  }
  list(name) { if (!this.lists.has(name)) this.lists.set(name, []); return this.lists.get(name); }
  // 評分時「等待」不會真的等，只把時鐘往前撥
  now() { return this.interactive ? performance.now() : this.waited; }
  *pause(ms) { if (this.interactive) yield { type: 'wait', ms }; else this.waited += ms; }
  text(v) {
    const s = str(v);
    if (s.length > LIMITS.text) throw new RunError('文字太長了，檢查一下是不是一直在組合字串。');
    return s;
  }
  tick() {
    if (++this.steps > LIMITS.steps || (this.steps % 1024 === 0 && Date.now() > this.deadline))
      throw new RunError('程式跑太久了，可能是停不下來的迴圈。檢查「重複」的條件有沒有機會改變。');
  }
  ev(e) {
    const N = (k) => num(this.ev(e[k])), S = (k) => this.text(this.ev(e[k]));
    switch (e.op) {
      case 'lit': return e.v;
      case 'false': return false;
      case 'bool': return e.M === 'true';
      case 'answer': return this.answer;
      case 'var': return this.vars.get(e.V) ?? 0;
      case 'arg': return this.frames.at(-1)?.get(e.N) ?? 0;
      case 'argb': return this.frames.at(-1)?.get(e.N) ?? false;
      case 'timer': return (this.now() - this.timerStart) / 1000;
      case 'current': return CURRENT[e.M](new Date());
      case 'days2000': { const d = new Date(), z = new Date(2000, 0, 1); return (d - z - (d.getTimezoneOffset() - z.getTimezoneOffset()) * 60000) / 86400000; }
      case 'username': return this.username;
      case 'add': return N('A') + N('B');
      case 'sub': return N('A') - N('B');
      case 'mul': return N('A') * N('B');
      case 'div': return N('A') / N('B');
      case 'pow': return N('A') ** N('B');
      case 'mod': { const a = N('A'), m = N('B'); const r = a % m; return r !== 0 && r < 0 !== m < 0 ? r + m : r; }
      case 'random': {
        const a = N('A'), z = N('B'), lo = Math.min(a, z), hi = Math.max(a, z);
        return Number.isInteger(a) && Number.isInteger(z) ? lo + Math.floor(Math.random() * (hi - lo + 1)) : lo + Math.random() * (hi - lo);
      }
      case 'lt': return compare(this.ev(e.A), this.ev(e.B)) < 0;
      case 'gt': return compare(this.ev(e.A), this.ev(e.B)) > 0;
      case 'eq': return compare(this.ev(e.A), this.ev(e.B)) === 0;
      case 'ne': return compare(this.ev(e.A), this.ev(e.B)) !== 0;
      case 'le': return compare(this.ev(e.A), this.ev(e.B)) <= 0;
      case 'ge': return compare(this.ev(e.A), this.ev(e.B)) >= 0;
      case 'and': return this.ev(e.A) && this.ev(e.B);
      case 'or': return this.ev(e.A) || this.ev(e.B);
      case 'not': return !this.ev(e.A);
      case 'join': return this.text(S('A') + S('B'));
      case 'letter': return [...S('A')][Math.floor(N('I')) - 1] ?? '';
      case 'length': return [...S('A')].length;
      case 'contains': return S('A').toLowerCase().includes(S('B').toLowerCase());
      case 'round': return Math.round(N('A'));
      case 'math': return MATH[e.M](N('A'));
      case 'item': { const l = this.list(e.L); return l[listIndex(this.ev(e.I), l.length) - 1] ?? ''; }
      case 'lvalue': { const l = this.list(e.L); return this.text(l.join(l.every((x) => typeof x === 'string' && x.length === 1) ? '' : ' ')); }
      case 'llen': return this.list(e.L).length;
      case 'lindex': { const v = this.ev(e.A); return this.list(e.L).findIndex((x) => compare(x, v) === 0) + 1; }
      case 'lhas': { const v = this.ev(e.A); return this.list(e.L).some((x) => compare(x, v) === 0); }
    }
    throw new RunError(`不認識的積木：${e.op}`);
  }
  // 每執行一個積木就 yield 一次，讓畫面可以做慢動作
  *run() {
    try { yield* this.block(this.program.main); }
    catch (e) { if (e instanceof Jump) throw new RunError(OUTSIDE); if (!(e instanceof Stop)) throw e; }
  }
  *block(list) { for (const s of list) { this.tick(); yield { type: 'step', id: s.id }; yield* this.exec(s); } }
  // 跑一次迴圈內容；遇到「中斷循環」回傳 true
  *body(list) {
    try { yield* this.block(list); } catch (e) { if (!(e instanceof Jump)) throw e; return !e.next; }
  }
  *exec(s) {
    switch (s.op) {
      case 'say': case 'sayfor':
        if (this.output.length >= LIMITS.lines) throw new RunError('輸出太多行了，檢查迴圈會不會停。');
        this.output.push(this.text(this.ev(s.A)));
        if (s.op === 'sayfor') yield* this.pause(Math.max(0, num(this.ev(s.N))) * 1000);
        return;
      case 'debug': // 訊息視窗只給自己看，不算輸出
        if (this.messages.length >= LIMITS.lines) throw new RunError('訊息太多行了，檢查迴圈會不會停。');
        this.messages.push(this.text(this.ev(s.A))); return;
      case 'break': case 'continue': throw new Jump(s.op === 'continue');
      case 'think': case 'thinkfor': // 「想著」只顯示，不算輸出
        this.thought = this.text(this.ev(s.A));
        if (s.op === 'thinkfor') { yield* this.pause(Math.max(0, num(this.ev(s.N))) * 1000); this.thought = ''; }
        return;
      case 'wait': yield* this.pause(Math.max(0, num(this.ev(s.N))) * 1000); return;
      case 'waituntil': while (!this.ev(s.C)) { this.tick(); yield* this.pause(16); } return;
      case 'resettimer': this.timerStart = this.now(); return;
      case 'show': this.hidden.delete('v:' + s.V); return;
      case 'hide': this.hidden.add('v:' + s.V); return;
      case 'lshow': this.hidden.delete('l:' + s.L); return;
      case 'lhide': this.hidden.add('l:' + s.L); return;
      case 'ask': {
        const prompt = this.text(this.ev(s.A));
        if (this.pos < this.input.length) this.answer = this.input[this.pos++];
        else if (this.interactive) this.answer = yield { type: 'ask', prompt, id: s.id };
        else { this.answer = ''; this.missing++; }
        return;
      }
      case 'set': this.vars.set(s.V, this.ev(s.A)); return;
      case 'change': this.vars.set(s.V, num(this.vars.get(s.V) ?? 0) + num(this.ev(s.A))); return;
      case 'if': if (this.ev(s.C)) yield* this.block(s.DO); return;
      case 'ifelse': yield* this.block(this.ev(s.C) ? s.DO : s.ELSE); return;
      case 'repeat': {
        const times = Math.round(num(this.ev(s.N)));
        for (let i = 0; i < times; i++) { this.tick(); if (yield* this.body(s.DO)) break; }
        return;
      }
      case 'while': case 'until':
        while (!this.ev(s.C) === (s.op === 'until')) { this.tick(); yield { type: 'step', id: s.id }; if (yield* this.body(s.DO)) break; }
        return;
      case 'forever': for (;;) { this.tick(); yield { type: 'step', id: s.id }; if (yield* this.body(s.DO)) return; }
      case 'stop': if (s.M !== 'other scripts in sprite') throw new Stop(s.M === 'all'); return;
      case 'ladd': case 'lins': {
        const l = this.list(s.L), v = this.ev(s.A);
        if (l.length >= LIMITS.list) throw new RunError('清單太長了，檢查迴圈會不會停。');
        if (s.op === 'ladd') { l.push(v); return; }
        const at = this.ev(s.I), i = at === 'last' ? l.length + 1 : listIndex(at, l.length + 1);
        if (i) l.splice(i - 1, 0, v);
        return;
      }
      case 'ldel': case 'lset': {
        const l = this.list(s.L), i = listIndex(this.ev(s.I), l.length, s.op === 'ldel');
        if (i === 'all') l.length = 0;
        if (i === 'all' || !i) return;
        if (s.op === 'ldel') l.splice(i - 1, 1); else l[i - 1] = this.ev(s.A);
        return;
      }
      case 'lclear': this.list(s.L).length = 0; return;
      case 'call': {
        const p = this.procs.get(s.name);
        if (!p) return;
        if (this.frames.length >= LIMITS.depth) throw new RunError('函式一直呼叫自己，停不下來。');
        const vals = s.args.map((a) => this.ev(a));
        this.frames.push(new Map(p.params.map((k, i) => [k, vals[i] ?? ''])));
        try { yield* this.block(p.body); }
        catch (e) { if (e instanceof Jump) throw new RunError(OUTSIDE); if (!(e instanceof Stop) || e.all) throw e; }
        finally { this.frames.pop(); }
        return;
      }
    }
    throw new RunError(`不認識的積木：${s.op}`);
  }
}

export function runAll(program, inputText) {
  const m = new Machine(program, tokens(inputText));
  let error = '';
  try { for (const _ of m.run()); } catch (e) { if (e instanceof RunError) error = e.message; else throw e; }
  return { output: m.output.join('\n'), error, missing: m.missing, unread: m.input.length - m.pos };
}
// 忽略每行結尾空白與最後的空行
export const normalize = (s) => s.replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').replace(/\n+$/, '');
export function grade(program, cases) {
  return cases.map((c) => {
    const r = runAll(program, c.in);
    return { ...c, ...r, ok: !r.error && normalize(r.output) === normalize(c.out) };
  });
}
