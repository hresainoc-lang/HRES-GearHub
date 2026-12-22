// 內建題庫（原創題目）。solve 是獨立寫的正確答案，用來產生測資；solution 是參考積木解答。
// tests/engine.test.mjs 會確認兩者對每一筆測資都一致。
const lit = (x) => (x !== null && typeof x === 'object' ? x : { op: 'lit', v: String(x) });
const two = (op) => (A, B) => ({ op, A: lit(A), B: lit(B) });
const raw2 = (op) => (A, B) => ({ op, A, B });
const v = (V) => ({ op: 'var', V });
const answer = { op: 'answer' };
const say = (A) => ({ op: 'say', A: lit(A) });
const ask = (A) => ({ op: 'ask', A: lit(A) });
const set = (V, A) => ({ op: 'set', V, A: lit(A) });
const change = (V, A) => ({ op: 'change', V, A: lit(A) });
const repeat = (N, ...DO) => ({ op: 'repeat', N: lit(N), DO });
const until = (C, ...DO) => ({ op: 'until', C, DO });
const when = (C, ...DO) => ({ op: 'if', C, DO });
const either = (C, DO, ELSE) => ({ op: 'ifelse', C, DO, ELSE });
const [add, sub, mul, div, mod, lt, eq, gt, join] = ['add', 'sub', 'mul', 'div', 'mod', 'lt', 'eq', 'gt', 'join'].map(two);
const [or] = ['or'].map(raw2);
const floor = (A) => ({ op: 'math', M: 'floor', A });
const ladd = (A, L) => ({ op: 'ladd', A: lit(A), L });
const item = (I, L) => ({ op: 'item', I: lit(I), L });
const lset = (I, L, A) => ({ op: 'lset', I: lit(I), L, A: lit(A) });
const llen = (L) => ({ op: 'llen', L });
const letter = (I, A) => ({ op: 'letter', I: lit(I), A: lit(A) });
const length = (A) => ({ op: 'length', A: lit(A) });
const call = (name, ...args) => ({ op: 'call', name, args: args.map(lit) });
const read = (name, prompt) => [ask(prompt), set(name, answer)];
const sum = (a) => a.reduce((x, y) => x + y, 0);

export const UNITS = [
  { name: '說和問', about: '讓程式讀進資料，再把結果說出來', problems: [
    { id: 'hello', title: '打招呼', demo: true, desc: '輸入一個名字，說出「你好，」再接上名字。',
      inputs: ['小安', '阿德', 'Mia', '和仁'], solve: ([s]) => '你好，' + s,
      hint: '「字串組合」可以把兩段文字接在一起。',
      solution: [ask('你叫什麼名字？'), say(join('你好，', answer))] },
    { id: 'add2', title: '兩數相加', desc: '輸入兩個整數，說出它們的和。',
      inputs: ['3 5', '10 -4', '0 0', '1234 8766', '-7 -8'], solve: ([a, b]) => +a + +b,
      hint: '第二次詢問會蓋掉第一次的答案，所以要先用變數把第一個數記下來。',
      solution: [...read('a', '第一個數'), ask('第二個數'), say(add(v('a'), answer))] },
    { id: 'tickets', title: '園遊會點券', desc: '一張點券 10 元。輸入每個人要買的張數和人數，說出總共要付多少元。',
      inputs: ['5 4', '1 1', '12 28', '0 9', '30 600'], solve: ([a, b]) => a * b * 10,
      hint: '先算全部有幾張，再乘以 10。',
      solution: [...read('張數', '每人幾張'), ...read('人數', '幾個人'), say(mul(mul(v('張數'), v('人數')), 10))] },
    { id: 'share', title: '分餅乾', desc: '有 A 塊餅乾平均分給 B 個人。第一行說出每人分到幾塊，第二行說出剩下幾塊。',
      inputs: ['17 5', '20 4', '3 8', '100 7', '1 1'], solve: ([a, b]) => [Math.floor(a / b), a % b],
      hint: '每人幾塊：相除後「無條件捨去」。剩下幾塊：用「餘數」。',
      solution: [...read('餅乾', '有幾塊餅乾'), ...read('人數', '有幾個人'), say(floor(div(v('餅乾'), v('人數')))), say(mod(v('餅乾'), v('人數')))] },
  ] },
  { name: '判斷', about: '依照條件，決定要做哪一件事', problems: [
    { id: 'oddeven', title: '單數還是雙數', demo: true, desc: '輸入一個正整數，是 2 的倍數就說「雙數」，不是就說「單數」。',
      inputs: ['4', '7', '1', '100', '99999'], solve: ([n]) => (n % 2 ? '單數' : '雙數'),
      hint: '除以 2 的餘數是 0，就是雙數。',
      solution: [ask('輸入一個數'), either(eq(mod(answer, 2), 0), [say('雙數')], [say('單數')])] },
    { id: 'bigger', title: '比較大的數', desc: '輸入兩個整數，說出比較大的那個。一樣大就說出那個數。',
      inputs: ['3 9', '9 3', '5 5', '-2 -10', '100 99'], solve: ([a, b]) => Math.max(a, b),
      hint: '用變數記住兩個數，再用「如果…否則」比較。',
      solution: [...read('a', '第一個數'), ...read('b', '第二個數'), either(gt(v('a'), v('b')), [say(v('a'))], [say(v('b'))])] },
    { id: 'fever', title: '量體溫', desc: '輸入體溫。小於 36 說「再量一次」，大於 37.5 說「請到保健室」，其他說「可以進校園」。',
      inputs: ['36.5', '35.2', '38.1', '37.5', '36', '37.6'], solve: ([t]) => (t < 36 ? '再量一次' : t > 37.5 ? '請到保健室' : '可以進校園'),
      hint: '三種情況：在「否則」裡面再放一個「如果…否則」。',
      solution: [ask('體溫幾度'), either(lt(answer, 36), [say('再量一次')], [either(gt(answer, 37.5), [say('請到保健室')], [say('可以進校園')])])] },
    { id: 'triangle', title: '能不能圍成三角形', desc: '輸入三根小棒的長度。任兩根加起來都比第三根長，就說「可以」，不然說「不行」。',
      inputs: ['3 4 5', '1 2 3', '5 5 5', '9 2 3', '2 9 3', '2 3 9', '7 10 5'],
      solve: ([a, b, c]) => (+a + +b > +c && +a + +c > +b && +b + +c > +a ? '可以' : '不行'),
      hint: '要檢查三次。只要有一次「兩根的和不大於第三根」就不行。',
      solution: [...read('a', '第一根'), ...read('b', '第二根'), ...read('c', '第三根'), set('結果', '可以'),
        when({ op: 'not', A: gt(add(v('a'), v('b')), v('c')) }, set('結果', '不行')),
        when({ op: 'not', A: gt(add(v('a'), v('c')), v('b')) }, set('結果', '不行')),
        when({ op: 'not', A: gt(add(v('b'), v('c')), v('a')) }, set('結果', '不行')), say(v('結果'))] },
  ] },
  { name: '重複', about: '用迴圈把一樣的事做很多次', problems: [
    { id: 'countdown', title: '火箭倒數', demo: true, desc: '輸入正整數 N，從 N 開始倒數到 1，每個數說一行，最後說「發射」。',
      inputs: ['3', '1', '5', '10'], solve: ([n]) => [...Array.from({ length: +n }, (_, i) => n - i), '發射'],
      hint: '每說完一個數，就把變數改變 -1。',
      solution: [ask('從幾開始倒數'), set('n', answer), repeat(answer, say(v('n')), change('n', -1)), say('發射')] },
    { id: 'sum1n', title: '從 1 加到 N', desc: '輸入正整數 N，說出 1 + 2 + … + N 的總和。',
      inputs: ['5', '1', '10', '100', '1000'], solve: ([n]) => (n * (+n + 1)) / 2,
      hint: '需要兩個變數：一個數到第幾個，一個存總和。',
      solution: [ask('N 是多少'), set('i', 1), set('總和', 0), repeat(answer, change('總和', v('i')), change('i', 1)), say(v('總和'))] },
    { id: 'table', title: '乘法表的一排', desc: '輸入 N，說出 N × 1 到 N × 9 的算式，每個算式一行，例如 3x1=3。乘號請用小寫字母 x。',
      inputs: ['3', '7', '1', '12'], solve: ([n]) => Array.from({ length: 9 }, (_, i) => `${n}x${i + 1}=${n * (i + 1)}`),
      hint: '一次「字串組合」只能接兩段，要接更多段就一層包一層。',
      solution: [...read('n', '哪個數'), set('i', 1), repeat(9, say(join(join(join(join(v('n'), 'x'), v('i')), '='), mul(v('n'), v('i')))), change('i', 1))] },
    { id: 'piggy', title: '存錢筒', desc: '每次輸入一筆存進去的錢，輸入 0 表示存完了。說出總共存了多少錢。',
      inputs: ['10 5 50 0', '0', '1 1 1 1 1 0', '500 1000 250 0'], solve: (a) => sum(a.map(Number)),
      hint: '不知道會有幾筆，所以用「重複直到」答案 = 0。',
      solution: [set('總共', 0), ask('存多少錢'), until(eq(answer, 0), change('總共', answer), ask('存多少錢')), say(v('總共'))] },
  ] },
  { name: '找規律', about: '迴圈加上判斷，解出更多問題', problems: [
    { id: 'max', title: '跳遠冠軍', demo: true, desc: '先輸入人數 N，再輸入 N 個跳遠成績（公分）。說出最遠的成績。',
      inputs: ['4 210 185 240 199', '1 150', '3 100 100 100', '5 305 290 280 270 260', '5 10 20 30 40 50'], solve: ([, ...a]) => Math.max(...a),
      hint: '用一個變數記住目前最遠的成績，遇到更遠的就換掉。',
      solution: [ask('有幾個人'), set('最遠', 0), repeat(answer, ask('成績'), when(gt(answer, v('最遠')), set('最遠', answer))), say(v('最遠'))] },
    { id: 'factors', title: '有幾個因數', desc: '輸入正整數 N（不超過 1000），說出它有幾個因數。',
      inputs: ['12', '1', '7', '36', '1000'], solve: ([n]) => { let c = 0; for (let i = 1; i <= n; i++) if (n % i === 0) c++; return c; },
      hint: '從 1 試到 N，餘數是 0 的就是因數。',
      solution: [...read('n', '輸入 N'), set('i', 1), set('個數', 0), repeat(v('n'), when(eq(mod(v('n'), v('i')), 0), change('個數', 1)), change('i', 1)), say(v('個數'))] },
    { id: 'digits', title: '數字加起來', desc: '輸入一個正整數，把每一位數字加起來。例如 528 是 5 + 2 + 8 = 15。',
      inputs: ['528', '7', '1000', '99999', '1234567'], solve: ([s]) => sum([...s].map(Number)),
      hint: '把輸入當成文字，一個字一個字拿出來加。',
      solution: [...read('數', '輸入一個數'), set('i', 1), set('和', 0), repeat(length(v('數')), change('和', letter(v('i'), v('數'))), change('i', 1)), say(v('和'))] },
    { id: 'prime', title: '是不是質數', desc: '質數是大於 1，而且因數只有 1 和自己的數。輸入正整數 N（不超過 1000），是質數就說「是」，不是就說「不是」。',
      inputs: ['7', '1', '2', '9', '91', '997'], solve: ([n]) => { let c = 0; for (let i = 1; i <= n; i++) if (n % i === 0) c++; return c === 2 ? '是' : '不是'; },
      hint: '質數剛好有 2 個因數。上一題「有幾個因數」可以派上用場。',
      solution: [...read('n', '輸入 N'), set('i', 1), set('個數', 0), repeat(v('n'), when(eq(mod(v('n'), v('i')), 0), change('個數', 1)), change('i', 1)), either(eq(v('個數'), 2), [say('是')], [say('不是')])] },
  ] },
  { name: '清單', about: '把很多資料存起來，再慢慢處理', problems: [
    { id: 'reverse', title: '倒著唸', demo: true, desc: '先輸入 N，再輸入 N 個詞。把這些詞倒過來說，每個一行。',
      inputs: ['3 紅 黃 藍', '1 貓', '4 春 夏 秋 冬', '5 a b c d e'], solve: ([, ...a]) => a.reverse(),
      hint: '先全部放進清單，再從最後一項往前說。',
      solution: [...read('n', '有幾個詞'), repeat(v('n'), ask('輸入詞'), ladd(answer, '詞')), repeat(v('n'), say(item(v('n'), '詞')), change('n', -1))] },
    { id: 'above', title: '超過平均', desc: '先輸入 N，再輸入 N 個分數。說出有幾個分數比平均高。',
      inputs: ['4 60 70 80 90', '3 50 50 50', '1 100', '5 0 0 0 0 100', '6 71 72 73 74 75 76'],
      solve: ([, ...a]) => { const n = a.map(Number), m = sum(n) / n.length; return n.filter((x) => x > m).length; },
      hint: '要先算完平均才能比較，所以分數得先存進清單。',
      solution: [...read('n', '幾個分數'), set('總分', 0), repeat(v('n'), ask('分數'), ladd(answer, '分數'), change('總分', answer)), set('i', 1), set('人數', 0),
        repeat(v('n'), when(gt(item(v('i'), '分數'), div(v('總分'), v('n'))), change('人數', 1)), change('i', 1)), say(v('人數'))] },
    { id: 'find', title: '找座位', desc: '先輸入 N，再輸入 N 個名字（依座位順序，不會重複），最後輸入要找的名字。說出他坐第幾個；找不到就說「找不到」。',
      inputs: ['3 小安 阿德 小美 阿德', '2 小安 阿德 大華', '1 小美 小美', '4 A B C D D'],
      solve: (a) => { const n = +a[0], i = a.slice(1, n + 1).indexOf(a[n + 1]); return i < 0 ? '找不到' : i + 1; },
      hint: '清單有「在清單的第幾項」積木，找不到時會得到 0。',
      solution: [ask('有幾個人'), repeat(answer, ask('名字'), ladd(answer, '座位')), ask('要找誰'), set('位置', { op: 'lindex', A: answer, L: '座位' }),
        either(eq(v('位置'), 0), [say('找不到')], [say(v('位置'))])] },
    { id: 'sort', title: '排隊伍', desc: '先輸入 N，再輸入 N 個身高。由矮到高說出來，每個一行。',
      inputs: ['4 150 142 160 138', '1 120', '3 130 130 125', '6 6 5 4 3 2 1', '5 9 10 8 100 11'], solve: ([, ...a]) => a.map(Number).sort((x, y) => x - y),
      hint: '比較相鄰的兩個人，前面比較高就交換。重複做很多輪就排好了。',
      solution: [...read('n', '有幾個人'), repeat(v('n'), ask('身高'), ladd(answer, '隊伍')),
        repeat(v('n'), set('i', 1), repeat(sub(v('n'), 1),
          when(gt(item(v('i'), '隊伍'), item(add(v('i'), 1), '隊伍')), set('暫存', item(v('i'), '隊伍')), lset(v('i'), '隊伍', item(add(v('i'), 1), '隊伍')), lset(add(v('i'), 1), '隊伍', v('暫存'))),
          change('i', 1))),
        set('i', 1), repeat(llen('隊伍'), say(item(v('i'), '隊伍')), change('i', 1))] },
  ] },
  { name: '自訂積木', about: '把常用的步驟做成自己的積木', problems: [
    { id: 'stars', title: '星星階梯', demo: false, desc: '輸入 N，說出 N 行星星：第 1 行 1 顆、第 2 行 2 顆……第 N 行 N 顆。',
      inputs: ['3', '1', '5', '8'], solve: ([n]) => Array.from({ length: +n }, (_, i) => '*'.repeat(i + 1)),
      hint: '做一個自訂積木「畫星星」，參數是要畫幾顆。',
      procs: [{ name: '畫星星', params: ['顆數'], body: [set('一行', ''), repeat(v('顆數'), set('一行', join(v('一行'), '*'))), say(v('一行'))] }],
      solution: [ask('幾行'), set('i', 1), repeat(answer, call('畫星星', v('i')), change('i', 1))] },
    { id: 'gcd', title: '最大公因數', desc: '輸入兩個正整數，說出它們的最大公因數。',
      inputs: ['12 18', '7 5', '100 75', '9 9', '1071 462'], solve: ([a, b]) => { let g = 1; for (let i = 1; i <= Math.min(a, b); i++) if (a % i === 0 && b % i === 0) g = i; return g; },
      hint: '輾轉相除：把（大, 小）換成（小, 大除以小的餘數），一直做到餘數是 0。',
      procs: [{ name: '輾轉相除', params: ['大', '小'], body: [either(eq(v('小'), 0), [say(v('大'))], [call('輾轉相除', v('小'), mod(v('大'), v('小')))])] }],
      solution: [...read('a', '第一個數'), ask('第二個數'), call('輾轉相除', v('a'), answer)] },
  ] },
];

for (const u of UNITS) for (const p of u.problems) {
  p.unit = u.name;
  p.cases = p.inputs.map((s) => ({ in: s, out: [p.solve(s.split(' '))].flat().join('\n') }));
  p.solution = { main: p.solution, procs: p.procs ?? [] };
}
export const BUILTIN = UNITS.flatMap((u) => u.problems);
