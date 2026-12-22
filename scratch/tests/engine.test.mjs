// 執行：node --test scratch/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { BUILTIN, UNITS } from '../js/problems.js';
import { runAll, grade, compare, normalize } from '../js/engine.js';
import { toPython } from '../js/python.js';

const L = (v) => ({ op: 'lit', v: String(v) });
const main = (...s) => ({ main: s, procs: [] });
const val = (e) => runAll(main({ op: 'say', A: e }), '').output;

test('題號不重複', () => assert.equal(new Set(BUILTIN.map((p) => p.id)).size, BUILTIN.length));
test('每單元 10 題，難度由淺到深', () => {
  for (const u of UNITS) {
    const lv = u.problems.map((p) => p.level);
    assert.equal(lv.length, 10, u.name);
    assert.deepEqual(lv, [...lv].sort(), u.name);
    assert.deepEqual([...new Set(lv)], [1, 2, 3], u.name);
  }
});
for (const p of BUILTIN) test(`參考解答：${p.title}`, () => {
  for (const r of grade(p.solution, p.cases)) assert.ok(r.ok, JSON.stringify(r));
});
test('Python 對照與積木結果相同', () => {
  const jobs = BUILTIN.map((p) => ({ title: p.title, code: toPython(p.solution), cases: p.cases }));
  const runner = `
import sys, json, io, builtins, contextlib
bad = []
for j in json.load(sys.stdin):
    for c in j['cases']:
        it = iter(c['in'].split())
        out = io.StringIO()
        g = {'__name__': 'x', 'input': lambda *a: next(it)}
        try:
            with contextlib.redirect_stdout(out): exec(j['code'], g)
            r = out.getvalue()
        except Exception as e: r = repr(e)
        if r.strip() != c['out'].strip(): bad.append([j['title'], c, r, j['code']])
print(json.dumps(bad, ensure_ascii=False))`;
  const r = spawnSync('python3', ['-c', runner], { input: JSON.stringify(jobs), encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const bad = JSON.parse(r.stdout);
  assert.deepEqual(bad, []);
});
test('Scratch 的值規則', () => {
  assert.equal(compare('10', '9') > 0, true);
  assert.equal(compare('abc', 'ABC'), 0);
  assert.equal(compare('', 0) !== 0, true);
  assert.equal(val({ op: 'mod', A: L(-1), B: L(5) }), '4');
  assert.equal(val({ op: 'mod', A: L(1), B: L(-5) }), '-4');
  assert.equal(val({ op: 'add', A: L('abc'), B: L(5) }), '5');
  assert.equal(val({ op: 'letter', I: L(9), A: L('ab') }), '');
});
test('停不下來的程式會被擋下', () => {
  assert.match(runAll(main({ op: 'forever', DO: [] }), '').error, /太久/);
  assert.match(runAll(main({ op: 'repeat', N: L('Infinity'), DO: [] }), '').error, /太久/);
  const v = { op: 'var', V: 'x' };
  assert.match(runAll(main({ op: 'set', V: 'x', A: L('aaaa') }, { op: 'forever', DO: [{ op: 'set', V: 'x', A: { op: 'join', A: v, B: v } }] }), '').error, /太長/);
  const rec = { op: 'call', name: 'f', args: [] };
  assert.match(runAll({ main: [rec], procs: [{ name: 'f', params: [], body: [rec] }] }, '').error, /呼叫自己/);
});
test('停止：全部與這個自訂積木', () => {
  const p = (M) => ({ main: [{ op: 'call', name: 'f', args: [] }, { op: 'say', A: L('後面') }], procs: [{ name: 'f', params: [], body: [{ op: 'stop', M }] }] });
  assert.equal(runAll(p('all'), '').output, ''); assert.equal(runAll(p('this'), '').output, '後面');
});
test('比對輸出忽略行尾空白', () => assert.equal(normalize('a \r\nb\n\n'), 'a\nb'));
