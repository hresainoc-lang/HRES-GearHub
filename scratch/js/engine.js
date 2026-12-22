// 執行引擎：直接走訪積木語法樹，不使用 eval。值的規則比照 Scratch（文字與數字自動轉換）。
export const LIMITS = { steps: 400000, ms: 3000, text: 100000, list: 20000, lines: 2000, depth: 400 };
export class RunError extends Error {}
class Stop { constructor(all) { this.all = all; } }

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
export const tokens = (text) => text.split(/\s+/).filter(Boolean);

export class Machine {
  // interactive：輸入讀完時暫停等使用者輸入；否則給空白
  constructor(program, input = [], { interactive = false } = {}) {
    Object.assign(this, { program, input, interactive });
    this.pos = 0; this.vars = new Map(); this.lists = new Map();
    this.answer = ''; this.output = []; this.frames = []; this.steps = 0; this.missing = 0;
    this.procs = new Map(program.procs.map((p) => [p.name, p]));
    this.deadline = interactive ? Infinity : Date.now() + LIMITS.ms;
  }
  list(name) { if (!this.lists.has(name)) this.lists.set(name, []); return this.lists.get(name); }
  scope(name) { const f = this.frames.at(-1); return f?.has(name) ? f : this.vars; }
  text(v) {
    const s = str(v);
    if (s.length > LIMITS.text) throw new RunError('文字太長了，檢查一下是不是一直在組合字串。');
    return s;
  }
  tick() {
    if (++this.steps > LIMITS.steps || (this.steps % 1024 === 0 && Date.now() > this.deadline))
      throw new RunError('程式跑太久了，可能是停不下來的迴圈。檢查「重複直到」的條件有沒有機會成立。');
  }
  ev(e) {
    const N = (k) => num(this.ev(e[k])), S = (k) => this.text(this.ev(e[k]));
    switch (e.op) {
      case 'lit': return e.v;
      case 'false': return false;
      case 'answer': return this.answer;
      case 'var': return this.scope(e.V).get(e.V) ?? 0;
      case 'add': return N('A') + N('B');
      case 'sub': return N('A') - N('B');
      case 'mul': return N('A') * N('B');
      case 'div': return N('A') / N('B');
      case 'mod': { const a = N('A'), m = N('B'); const r = a % m; return r !== 0 && r < 0 !== m < 0 ? r + m : r; }
      case 'random': {
        const a = N('A'), z = N('B'), lo = Math.min(a, z), hi = Math.max(a, z);
        return Number.isInteger(a) && Number.isInteger(z) ? lo + Math.floor(Math.random() * (hi - lo + 1)) : lo + Math.random() * (hi - lo);
      }
      case 'lt': return compare(this.ev(e.A), this.ev(e.B)) < 0;
      case 'gt': return compare(this.ev(e.A), this.ev(e.B)) > 0;
      case 'eq': return compare(this.ev(e.A), this.ev(e.B)) === 0;
      case 'and': return this.ev(e.A) && this.ev(e.B);
      case 'or': return this.ev(e.A) || this.ev(e.B);
      case 'not': return !this.ev(e.A);
      case 'join': return this.text(S('A') + S('B'));
      case 'letter': return [...S('A')][Math.floor(N('I')) - 1] ?? '';
      case 'length': return [...S('A')].length;
      case 'contains': return S('A').toLowerCase().includes(S('B').toLowerCase());
      case 'round': return Math.round(N('A'));
      case 'math': return Math[e.M](N('A'));
      case 'item': return this.list(e.L)[Math.floor(N('I')) - 1] ?? '';
      case 'llen': return this.list(e.L).length;
      case 'lindex': { const v = this.ev(e.A); return this.list(e.L).findIndex((x) => compare(x, v) === 0) + 1; }
      case 'lhas': { const v = this.ev(e.A); return this.list(e.L).some((x) => compare(x, v) === 0); }
    }
    throw new RunError(`不認識的積木：${e.op}`);
  }
  // 每執行一個積木就 yield 一次，讓畫面可以做慢動作
  *run() {
    try { yield* this.block(this.program.main); }
    catch (e) { if (!(e instanceof Stop)) throw e; }
  }
  *block(list) { for (const s of list) { this.tick(); yield { type: 'step', id: s.id }; yield* this.exec(s); } }
  *exec(s) {
    switch (s.op) {
      case 'say':
        if (this.output.length >= LIMITS.lines) throw new RunError('輸出太多行了，檢查迴圈會不會停。');
        this.output.push(this.text(this.ev(s.A))); return;
      case 'ask': {
        const prompt = this.text(this.ev(s.A));
        if (this.pos < this.input.length) this.answer = this.input[this.pos++];
        else if (this.interactive) this.answer = yield { type: 'ask', prompt, id: s.id };
        else { this.answer = ''; this.missing++; }
        return;
      }
      case 'set': this.scope(s.V).set(s.V, this.ev(s.A)); return;
      case 'change': { const m = this.scope(s.V); m.set(s.V, num(m.get(s.V) ?? 0) + num(this.ev(s.A))); return; }
      case 'if': if (this.ev(s.C)) yield* this.block(s.DO); return;
      case 'ifelse': yield* this.block(this.ev(s.C) ? s.DO : s.ELSE); return;
      case 'repeat': {
        const times = Math.round(num(this.ev(s.N)));
        for (let i = 0; i < times; i++) { this.tick(); yield* this.block(s.DO); }
        return;
      }
      case 'until': while (!this.ev(s.C)) { this.tick(); yield { type: 'step', id: s.id }; yield* this.block(s.DO); } return;
      case 'forever': for (;;) { this.tick(); yield { type: 'step', id: s.id }; yield* this.block(s.DO); }
      case 'stop': throw new Stop(s.M === 'all');
      case 'ladd': case 'lins': {
        const l = this.list(s.L), v = this.ev(s.A);
        if (l.length >= LIMITS.list) throw new RunError('清單太長了，檢查迴圈會不會停。');
        if (s.op === 'ladd') { l.push(v); return; }
        const i = Math.floor(num(this.ev(s.I)));
        if (i >= 1 && i <= l.length + 1) l.splice(i - 1, 0, v);
        return;
      }
      case 'ldel': case 'lset': {
        const l = this.list(s.L), i = Math.floor(num(this.ev(s.I)));
        if (i < 1 || i > l.length) return;
        if (s.op === 'ldel') l.splice(i - 1, 1); else l[i - 1] = this.ev(s.A);
        return;
      }
      case 'lclear': this.list(s.L).length = 0; return;
      case 'call': {
        const p = this.procs.get(s.name);
        if (!p) return;
        if (this.frames.length >= LIMITS.depth) throw new RunError('自訂積木一直呼叫自己，停不下來。');
        const vals = s.args.map((a) => this.ev(a));
        this.frames.push(new Map(p.params.map((k, i) => [k, vals[i] ?? ''])));
        try { yield* this.block(p.body); }
        catch (e) { if (!(e instanceof Stop) || e.all) throw e; }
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
