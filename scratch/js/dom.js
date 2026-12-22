// 建立元素：文字一律用 textContent，避免匯入的題目夾帶 HTML
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}
export const $ = (s, r = document) => r.querySelector(s);
export function dialog({ title, text, input, value = '', ok = '確定', cancel = '取消' }) {
  return new Promise((done) => {
    const field = input ? h('input', { type: 'text', value, maxlength: 40, 'aria-label': title }) : null;
    let result = null;
    const d = h('dialog', { class: 'dlg', onclose: () => { d.remove(); done(result); } },
      h('form', { method: 'dialog', onsubmit: () => { result = field ? field.value.trim() || null : true; } },
        h('h2', {}, title), text && h('p', {}, text), field,
        h('div', { class: 'row end' }, cancel && h('button', { type: 'button', onclick: () => d.close() }, cancel), h('button', { class: 'primary' }, ok))));
    document.body.append(d); d.showModal(); field?.select();
  });
}
let timer;
export function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 3500);
}
export function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  h('a', { href: url, download: name }).click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export async function pickFile(accept) {
  return new Promise((done) => { const i = h('input', { type: 'file', accept, onchange: async () => done(await i.files[0].text()) }); i.click(); });
}
