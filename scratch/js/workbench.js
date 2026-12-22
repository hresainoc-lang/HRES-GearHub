// 作答頁：積木區＋題目、試跑、評分、解答、Python
import { h, $, dialog, toast, download, pickFile } from './dom.js';
import { store } from './store.js';
import { Machine, RunError, tokens, grade } from './engine.js';
import { toPython } from './python.js';
import * as BK from './blocks.js';
import { fromOldState } from './migrate.js';
const { B } = BK;
const flag = (name, text) => [h('img', { src: `vendor/scratch-blocks/media/${name}`, alt: '', width: 20, height: 20 }), text];
// 草稿可能是舊版格式
const asXml = (d) => (typeof d === 'string' ? d : BK.toXml(fromOldState(d)));

const NO_HAT = '沒有「當綠旗被點擊」。到【專用】拿一塊出來，把積木接在它下面。';
export function openWorkbench(root, p, next) {
  const stage = h('div', { class: 'blocks', id: 'blocks' });
  const guide = h('div', { class: 'guide', hidden: true, 'aria-live': 'polite' });
  const panel = h('div', { class: 'panel-body', role: 'tabpanel' });
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const page = h('div', { class: 'bench', 'data-show': 'panel' },
    h('section', { class: 'left', 'aria-label': '積木區' },
      h('div', { class: 'tools' },
        h('button', { onclick: () => ws.undo(false) }, '復原'), h('button', { onclick: () => ws.undo(true) }, '重做'),
        h('button', { onclick: clearAll }, '全部清除'), h('button', { class: 'palette', onclick: () => { palette(!paletteOn); } }, '積木區'), h('span', { class: 'grow' }),
        h('button', { onclick: () => download(`${p.title}.json`, JSON.stringify({ practice: 2, title: p.title, blocks: BK.save(ws) }), 'application/json') }, '存成檔案'),
        h('button', { onclick: openFile }, '開啟檔案')),
      guide, stage),
    h('section', { class: 'right', 'aria-label': '題目與測試' }, tabs, panel),
    h('div', { class: 'switch' },
      h('button', { onclick: () => show('blocks') }, '積木'), h('button', { onclick: () => show('panel') }, '題目與測試')));
  root.replaceChildren(page);
  page.dataset.show = 'panel';

  const ws = BK.injectEditor(stage);
  if (new URLSearchParams(location.search).has('debug')) window.__ws = ws;
  // 螢幕窄的時候可以把積木區收起來
  let paletteOn = true;
  const palette = (on) => { paletteOn = on; B.hideChaff(); ws.getToolbox().setVisible(on); ws.getFlyout().setVisible(on); ws.resize(); };
  let restored = false;
  try { const d = store.draft(p.id); BK.load(ws, d ? asXml(d) : BK.EMPTY); restored = !!d; }
  catch { BK.load(ws, BK.EMPTY); toast('上次的積木讀不出來，已經換成空白的工作區'); }
  let saveTimer;
  const keep = () => { clearTimeout(saveTimer); saveTimer = null; store.saveDraft(p.id, BK.save(ws)); };
  ws.addChangeListener((e) => {
    if (e.isUiEvent) return;
    clearTimeout(saveTimer); saveTimer = setTimeout(keep, 400);
    updateGuide();
    if (tab === 'python') showPython();
  });
  const ro = new ResizeObserver(() => { B.svgResize(ws); if (answerWs) B.svgResize(answerWs); });
  ro.observe(stage);

  function show(which) { page.dataset.show = which; B.hideChaff(); requestAnimationFrame(() => B.svgResize(ws)); }
  async function clearAll() {
    if (!await dialog({ title: '清除全部積木？', text: '這一題拼好的積木會全部拿掉。按「復原」可以救回來。', ok: '全部清除' })) return;
    B.Events.setGroup(true);
    ws.getTopBlocks(false).forEach((b) => { if (b.type === 'event_whenflagclicked') b.getNextBlock()?.dispose(false); else b.dispose(false); });
    B.Events.setGroup(false);
  }
  async function openFile() {
    const text = await pickFile('.json');
    const before = BK.save(ws);
    try { const o = JSON.parse(text); if (!o.practice) throw 0; BK.load(ws, asXml(o.blocks)); keep(); updateGuide(); toast('已開啟'); }
    catch { BK.load(ws, before); toast('打不開這個檔案，請選從這裡「存成檔案」的 .json'); }
  }

  // ---- 操作指引 ----
  let guiding = !!p.demo && !store.done(p.id);
  function updateGuide() {
    if (!p.demo) return;
    document.querySelectorAll('.pointed').forEach((x) => x.classList.remove('pointed'));
    guide.hidden = false;
    if (!guiding) { guide.replaceChildren(h('span', {}, '這是示範題，可以一步一步帶你拼。'), h('button', { onclick: () => { guiding = true; updateGuide(); } }, '開始指引')); return; }
    const step = BK.nextStep(ws, p.solution);
    if (step?.cat) ws.getToolbox().getToolboxItemById(step.cat)?.getDiv()?.firstElementChild?.classList.add('pointed');
    guide.replaceChildren(h('strong', {}, step ? step.text : '拼好了！到「評分」看看對不對。'),
      step ? h('button', { onclick: () => { guiding = false; updateGuide(); } }, '關掉指引') : h('button', { onclick: () => { open('grade'); show('panel'); } }, '去評分'));
  }

  // ---- 分頁 ----
  const TABS = { task: ['題目', showTask], run: ['試跑', showRun], grade: ['評分', showGrade], answer: ['解答', showAnswer], python: ['Python', showPython] };
  let tab = 'task', answerWs = null;
  function open(name) {
    stopRun(); answerWs?.dispose(); answerWs = null;
    tab = name;
    tabs.replaceChildren(...Object.entries(TABS).map(([k, [t]]) => h('button', { role: 'tab', 'aria-selected': String(k === tab), onclick: () => open(k) }, t)));
    TABS[name][1]();
  }
  const io = (c) => h('div', { class: 'io' }, h('div', {}, h('b', {}, '輸入'), h('pre', {}, c.in || '（沒有輸入）')), h('div', {}, h('b', {}, '輸出'), h('pre', {}, c.out)));
  function showTask() {
    panel.replaceChildren(h('h1', {}, p.title), h('p', { class: 'desc' }, p.desc),
      h('h2', {}, '範例'), io(p.cases[0]), p.cases[1] && io(p.cases[1]),
      h('p', { class: 'note' }, '輸入用空白或換行隔開。每一次「詢問並等待」會讀走一個。'),
      p.hint && h('details', {}, h('summary', {}, '看提示'), h('p', {}, p.hint)),
      h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => open('run') }, '試跑我的積木')));
  }

  // ---- 試跑 ----
  let marked = null;
  function mark(id) { marked?.classList.remove('running'); marked = id ? ws.getBlockById(id)?.getSvgRoot() : null; marked?.classList.add('running'); }
  let runId = 0, runInput = p.cases[0].in, wake = null;
  function stopRun() { runId++; wake?.(null); wake = null; mark(null); }
  function showRun() {
    const area = h('textarea', { rows: 2, spellcheck: 'false', value: runInput, id: 'run-input', oninput: () => { runInput = area.value; drawTape(tokens(area.value), 0); } });
    const tape = h('div', { class: 'tape', 'aria-label': '輸入紙帶' }), out = h('pre', { class: 'out', 'aria-live': 'polite' }), watch = h('div', { class: 'watch' }), info = h('pre', { class: 'out' }), infoBox = h('div', { hidden: true }, h('h2', {}, '訊息視窗'), h('p', {}, '只給自己看，評分時不算。'), info), msg = h('div', { class: 'msg', role: 'status' });
    const drawTape = (list, pos) => {
      tape.replaceChildren(...(list.length ? list.map((t, i) => h('span', { class: i < pos ? 'used' : i === pos ? 'next' : '' }, t)) : [h('em', {}, '沒有輸入，程式詢問時再請你回答')]));
      tape.querySelector('.next')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    };
    const stopBtn = h('button', { hidden: true, onclick: () => { stopRun(); msg.textContent = '已停止'; idle(true); } }, ...flag('icons/control_stop.svg', '停止'));
    const go = h('button', { class: 'primary', onclick: () => run(0) }, ...flag('green-flag.svg', '開始')), slow = h('button', { onclick: () => run(450) }, '慢動作');
    const idle = (x) => { go.hidden = slow.hidden = !x; stopBtn.hidden = x; };
    const show2 = (v) => (v === '' ? '（空白）' : String(v));
    async function run(delay) {
      stopRun(); const me = runId;
      idle(false); out.textContent = ''; info.textContent = ''; infoBox.hidden = true; msg.replaceChildren(); watch.replaceChildren();
      if (!BK.toProgram(ws).hasHat) { msg.textContent = NO_HAT; idle(true); return; }
      const m = new Machine(BK.toProgram(ws), tokens(area.value), { interactive: true, username: store.who });
      m.hidden = ws.monitors.hidden();
      let shown = 0, told = 0;
      const paint = () => {
        if (m.output.length > shown) { out.append(m.output.slice(shown).join('\n') + '\n'); shown = m.output.length; out.scrollTop = out.scrollHeight; }
        if (m.messages.length > told) { infoBox.hidden = false; info.append(m.messages.slice(told).join('\n') + '\n'); told = m.messages.length; info.scrollTop = info.scrollHeight; }
        drawTape(m.input, m.pos);
        const see = (k) => ([name]) => !m.hidden.has(k + name);
        const rows = [...m.vars].filter(see('v:')).map(([k, v]) => [k, show2(v)]).concat([...m.lists].filter(see('l:')).map(([k, l]) => [k, `[ ${l.slice(0, 50).join('，')}${l.length > 50 ? '…' : ''} ]`]));
        for (const f of m.frames.slice(-1)) for (const [k, v] of f) rows.push([k, show2(v)]);
        if (m.thought) rows.unshift(['想著', m.thought]);
        watch.replaceChildren(...rows.map(([k, v]) => h('span', {}, h('b', {}, k), v)));
      };
      const pause = (ms) => new Promise((r) => { wake = r; setTimeout(r, ms); });
      const it = m.run(); let send, last = performance.now();
      try {
        for (;;) {
          const { value: ev, done } = it.next(send); send = undefined;
          if (done) break;
          if (ev.type === 'ask') {
            paint(); mark(ev.id);
            send = await new Promise((r) => {
              wake = r;
              const f = h('input', { type: 'text', 'aria-label': '回答', autocomplete: 'off' });
              msg.replaceChildren(h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); msg.replaceChildren(); r(f.value.trim()); } }, h('label', {}, ev.prompt || '請輸入'), f, h('button', { class: 'primary' }, '回答')));
              f.focus();
            });
            if (me !== runId) return;
          } else if (ev.type === 'wait') { paint(); await pause(ev.ms); if (me !== runId) return; }
          else if (delay) { paint(); mark(ev.id); await pause(delay); if (me !== runId) return; }
          else if (performance.now() - last > 30) { paint(); await new Promise((r) => setTimeout(r)); last = performance.now(); if (me !== runId) return; }
        }
        paint();
        msg.textContent = m.pos < m.input.length ? `跑完了，但還有 ${m.input.length - m.pos} 個輸入沒有讀` : m.output.length ? '跑完了' : '跑完了，但沒有說出任何東西。答案要用「說出」積木。';
      } catch (e) { if (!(e instanceof RunError)) throw e; paint(); msg.replaceChildren(h('span', { class: 'bad' }, e.message)); }
      finally { if (ws.rendered) ws.monitors.setHidden(m.hidden); if (me === runId) { mark(null); idle(true); } }
    }
    panel.replaceChildren(h('label', { for: 'run-input' }, '輸入'), area, tape,
      h('div', { class: 'row' }, go, slow, stopBtn), msg, h('h2', {}, '說出的內容'), out, infoBox, h('h2', {}, '變數和清單'), watch);
    drawTape(tokens(area.value), 0);
  }

  // ---- 評分 ----
  function showGrade() {
    const box = h('div', { class: 'results' });
    panel.replaceChildren(h('p', {}, `用 ${p.cases.length} 組測資檢查你的積木。輸出要和答案完全一樣，多說一句也算錯。`),
      h('div', { class: 'row' }, h('button', { class: 'primary', onclick: doGrade }, '開始評分')), box);
    function doGrade() {
      const prog = BK.toProgram(ws);
      if (!prog.main.length) { box.replaceChildren(h('p', { class: 'bad' }, prog.hasHat ? '「當綠旗被點擊」下面還沒有積木，先拼一點再來評分。' : NO_HAT)); return; }
      const rs = grade(prog, p.cases), ok = rs.filter((r) => r.ok).length, all = ok === rs.length;
      store.record(p.id, ok, rs.length); keep();
      const why = (r) => r.error || (r.missing ? '詢問的次數比輸入多，後面讀到的是空白。' : r.unread ? `還有 ${r.unread} 個輸入沒有讀。` : r.output ? '' : '沒有說出任何東西。');
      box.replaceChildren(h('div', { class: 'score ' + (all ? 'pass' : '') }, h('strong', {}, `${ok} / ${rs.length}`), h('span', {}, all ? '全部答對！' : '還差一點，打開沒過的測資看看哪裡不同。')),
        h('div', { class: 'punch' }, rs.map((r, i) => h('span', { class: r.ok ? 'ok' : 'no', title: `第 ${i + 1} 組` }, r.ok ? '✓' : '✗'))),
        ...rs.map((r, i) => !r.ok && h('details', { open: i === rs.findIndex((x) => !x.ok) }, h('summary', {}, `第 ${i + 1} 組沒過`), why(r) && h('p', { class: 'bad' }, why(r)),
          h('div', { class: 'io three' }, h('div', {}, h('b', {}, '輸入'), h('pre', {}, r.in || '（沒有輸入）')), h('div', {}, h('b', {}, '正確輸出'), h('pre', {}, r.out)), h('div', {}, h('b', {}, '你的輸出'), h('pre', {}, r.output.slice(0, 2000) || '（空白）'))))).filter(Boolean),
        all && next ? h('div', { class: 'row' }, h('a', { class: 'button primary', href: `#/p/${next.id}` }, `下一題：${next.title}`)) : '');
    }
  }

  // ---- 解答 ----
  function showAnswer() {
    if (!p.solution) return panel.replaceChildren(h('p', {}, '這一題沒有附解答。'));
    const d = store.done(p.id), tries = store.tries(p.id);
    if (!(d && d.passed === d.total) && tries < 3)
      return panel.replaceChildren(h('p', {}, `答對這一題，或評分 3 次以後就能看解答。你已經評分 ${tries} 次。`), h('div', { class: 'row' }, h('button', { onclick: () => open('task') }, '回去看題目')));
    const total = BK.countStatements(p.solution); let n = 1;
    const box = h('div', { class: 'answer' }), count = h('span', {});
    const draw = () => { BK.load(answerWs, BK.toXml(p.solution, n)); answerWs.resize(); count.textContent = `${n} / ${total}`; prev.disabled = n <= 1; fwd.disabled = all.disabled = n >= total; };
    const prev = h('button', { onclick: () => { n--; draw(); } }, '上一塊'), fwd = h('button', { class: 'primary', onclick: () => { n++; draw(); } }, '下一塊'), all = h('button', { onclick: () => { n = total; draw(); } }, '全部顯示');
    panel.replaceChildren(h('p', {}, '解法不只一種，這是其中一種。一塊一塊看，想想為什麼要放它。'), h('div', { class: 'row' }, prev, fwd, all, count), box);
    answerWs = BK.injectViewer(box);
    draw();
  }
  function showPython() {
    const code = toPython(BK.toProgram(ws));
    panel.replaceChildren(h('p', {}, '你的積木寫成 Python 是這樣。Python 的 input() 一次讀一整行，所以在 Python 裡每個輸入要各打一行。'),
      h('pre', { class: 'code' }, code), h('div', { class: 'row' }, h('button', { onclick: () => navigator.clipboard.writeText(code).then(() => toast('已複製'), () => toast('瀏覽器不讓網頁複製，請自己選取文字')) }, '複製')));
  }
  open('task'); updateGuide();
  if (restored) toast('接續上次拼到一半的積木');
  return () => { stopRun(); B.hideChaff(); if (saveTimer) keep(); ro.disconnect(); answerWs?.dispose(); ws.dispose(); };
}
