/* Анкета контрагента: форма строится из assets/data/anketa.json, отправка на api/anketa.php */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const form = $('#af'); if (!form) return;
  const toast = $('#toast'); let tt;
  const say = t => { toast.textContent = t; toast.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('is-on'), 2400); };
  const KEY = 'gw-anketa', NA = 'отсутствует';
  const TEL = '<a href="tel:88007750605">8 800 775-06-05</a> или <a href="tel:+79036224808">8 903 622-48-08</a>';
  let SCH = null, T = null, type = '', token = '', backend = false;
  const V = {}, Q = {};            // значения полей и ответы на вопросы: общие для ИП и юрлица, при переключении не теряются
  let tried = false;

  /* ---------- черновик в этой вкладке ---------- */
  const store = () => { try { const v = {}; for (const k in V) if (!/_passport$/.test(k)) v[k] = V[k]; sessionStorage.setItem(KEY, JSON.stringify({ type, v, q: Q })); } catch (e) {} };
  const restore = () => { try { const d = JSON.parse(sessionStorage.getItem(KEY) || 'null'); if (!d) return; Object.assign(V, d.v || {}); Object.assign(Q, d.q || {}); type = d.type || ''; } catch (e) {} };

  /* ---------- построение ---------- */
  const fields = () => T.groups.flatMap(g => g.fields);
  const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11) ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? b : c;
  function fieldHtml(f) {
    const id = 'f-' + f.name, val = V[f.name] || '', long = f.kind === 'long';
    const attr = `id="${id}" name="${f.name}" autocomplete="off" aria-describedby="${id}-h" ${f.opt ? '' : 'required aria-required="true"'} maxlength="${long ? 3000 : 600}"`;
    const input = long ? `<textarea ${attr} rows="2">${esc(val)}</textarea>`
      : `<input type="${f.kind === 'tel' ? 'tel' : 'text'}" ${attr} value="${esc(val)}"${f.kind === 'email' ? ' inputmode="email" autocapitalize="off" spellcheck="false"' : ''}${f.len ? ' inputmode="numeric"' : ''}>`;
    const tools = [f.same && `<button type="button" class="mini" data-same="${f.same}" data-for="${f.name}">Как юридический</button>`, f.na && `<button type="button" class="mini" data-na="${f.name}">Нет данных</button>`].filter(Boolean).join('');
    return `<div class="fl${long ? ' wide' : ''}" data-f="${f.name}"><div class="fl-h"><label for="${id}">${esc(f.label)}${f.opt ? ' <i>необязательно</i>' : ''}</label>${tools ? `<span class="fl-t">${tools}</span>` : ''}</div>${input}<p class="fh" id="${id}-h" hidden></p></div>`;
  }
  function build() {
    T = SCH.types[type];
    $('#groups').innerHTML = T.groups.map((g, i) => `<section class="g" id="g${i + 1}"><h2><span>${i + 1}</span>${esc(g.title)}</h2><div class="gf">${g.fields.map(fieldHtml).join('')}</div></section>`).join('');
    $('#gqN').textContent = T.groups.length + 1;
    $('#qs').innerHTML = T.questions.map((q, i) => {
      const a = Q[q.id] || {};
      return `<fieldset class="qq" data-q="${q.id}"><legend><span>Вопрос ${i + 1}</span>${esc(q.text)}</legend>
        <div class="yn" role="radiogroup"><label><input type="radio" name="${q.id}" value="yes"${a.v === 'yes' ? ' checked' : ''}><span>Да</span></label><label><input type="radio" name="${q.id}" value="no"${a.v === 'no' ? ' checked' : ''}><span>Нет</span></label></div>
        <div class="qd"${a.v === 'yes' ? '' : ' hidden'}><label for="${q.id}-d">${esc(q.hint)}</label><textarea id="${q.id}-d" rows="2" maxlength="3000" aria-describedby="${q.id}-h">${esc(a.d || '')}</textarea></div>
        <p class="fh" id="${q.id}-h" hidden></p></fieldset>`;
    }).join('');
    $('#tocO').innerHTML = T.groups.map((g, i) => `<li><a href="#g${i + 1}" data-g="${i}"><span>${i + 1}</span><b>${esc(g.title)}</b><i></i></a></li>`).join('') + `<li><a href="#gq" data-g="q"><span>${T.groups.length + 1}</span><b>Вопросы</b><i></i></a></li>`;
    $('#lay').hidden = false;
    $$('textarea', form).forEach(grow);
    tried = false; $('#err').hidden = true; progress(); spy();
  }
  const grow = el => { el.style.height = 'auto'; el.style.height = Math.min(el.scrollHeight + 2, 420) + 'px'; };

  /* ---------- проверка и счётчик ---------- */
  const qDone = q => { const a = Q[q.id] || {}; return a.v === 'no' || (a.v === 'yes' && (a.d || '').trim() !== ''); };
  const fDone = f => f.opt || (V[f.name] || '').trim() !== '';
  function progress() {
    if (!T) return;
    const need = fields().filter(f => !f.opt), all = need.length + T.questions.length;
    const done = need.filter(fDone).length + T.questions.filter(qDone).length;
    $('#progN').textContent = done; $('#progA').textContent = all; $('#progB').style.width = (all ? done / all * 100 : 0) + '%';
    T.groups.forEach((g, i) => { const n = g.fields.filter(f => !f.opt), d = n.filter(fDone).length, a = $(`#tocO [data-g="${i}"]`); a.classList.toggle('is-done', d === n.length); a.classList.toggle('is-miss', tried && d < n.length); $('i', a).textContent = d === n.length ? '' : `${d}/${n.length}`; });
    const qa = $('#tocO [data-g="q"]'), qd = T.questions.filter(qDone).length; qa.classList.toggle('is-done', qd === T.questions.length); qa.classList.toggle('is-miss', tried && qd < T.questions.length); $('i', qa).textContent = qd === T.questions.length ? '' : `${qd}/${T.questions.length}`;
  }
  // подсказка не запрещает отправку: у контрагентов из стран ЕАЭС номера другой длины
  function soft(f, v) {
    v = v.trim(); if (!v) return '';
    if (f.len && /^\d+$/.test(v) && !f.len.includes(v.length)) return `Обычно здесь ${f.len[0]} ${plural(f.len[0], 'цифра', 'цифры', 'цифр')}, а введено ${v.length}. Если это не опечатка, оставьте как есть.`;
    if (f.kind === 'email' && !/@/.test(v) && !/^(нет|отсутству|не предусм|-)/i.test(v)) return 'Похоже, это не адрес почты. Если почты нет, напишите «отсутствует».';
    return '';
  }
  function mark(f) {
    const box = $(`.fl[data-f="${f.name}"]`), el = $('input,textarea', box), h = $('.fh', box), v = V[f.name] || '';
    const bad = tried && !fDone(f), s = bad ? '' : soft(f, v);
    box.classList.toggle('is-bad', bad); box.classList.toggle('is-soft', !!s); bad ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid');
    h.textContent = bad ? 'Заполните поле. Если данных нет, напишите «отсутствует».' : s; h.hidden = !bad && !s;
    const na = $('[data-na]', box); if (na) na.hidden = v.trim() !== '';
  }
  function markQ(q) {
    const box = $(`.qq[data-q="${q.id}"]`), h = $('.fh', box), a = Q[q.id] || {}, bad = tried && !qDone(q);
    box.classList.toggle('is-bad', bad); h.textContent = bad ? (a.v === 'yes' ? 'Напишите подробности ответа.' : 'Выберите «Да» или «Нет».') : ''; h.hidden = !bad;
  }
  const markAll = () => { fields().forEach(mark); T.questions.forEach(markQ); };

  /* ---------- события ---------- */
  form.addEventListener('change', e => {
    const el = e.target;
    if (el.name === 'type') { type = el.value; build(); markAll(); store(); if (!$('#lay').dataset.seen) { $('#lay').dataset.seen = 1; $('#lay').scrollIntoView({ block: 'start' }); } return; }
    const qq = el.closest('.qq');
    if (qq && el.type === 'radio') { const id = qq.dataset.q; Q[id] = Object.assign(Q[id] || {}, { v: el.value }); const d = $('.qd', qq); d.hidden = el.value !== 'yes'; if (el.value === 'yes') $('textarea', d).focus(); markQ(T.questions.find(q => q.id === id)); progress(); store(); }
    if (el.id === 'consent') { $('#ckE').hidden = true; $('#ckL').classList.remove('is-bad'); }
  });
  form.addEventListener('input', e => {
    const el = e.target; if (el.tagName === 'TEXTAREA') grow(el);
    const qq = el.closest('.qq');
    if (qq && el.tagName === 'TEXTAREA') { const id = qq.dataset.q; Q[id] = Object.assign(Q[id] || {}, { d: el.value }); markQ(T.questions.find(q => q.id === id)); }
    else { const box = el.closest('.fl'); if (!box) return; const f = fields().find(x => x.name === box.dataset.f); V[f.name] = el.value; if (tried) mark(f); else { box.classList.remove('is-soft'); $('.fh', box).hidden = true; const na = $('[data-na]', box); if (na) na.hidden = el.value.trim() !== ''; } }
    progress(); store();
  });
  form.addEventListener('focusout', e => { const box = e.target.closest && e.target.closest('.fl'); if (box && T) mark(fields().find(x => x.name === box.dataset.f)); });
  form.addEventListener('click', e => {
    const b = e.target.closest('.mini'); if (!b) return;
    const name = b.dataset.na || b.dataset.for, el = $(`#f-${name}`);
    if (b.dataset.same) { const src = (V[b.dataset.same] || '').trim(); if (!src) { say('Сначала заполните юридический адрес'); return $(`#f-${b.dataset.same}`).focus(); } el.value = src; }
    else el.value = NA;
    V[name] = el.value; if (el.tagName === 'TEXTAREA') grow(el); mark(fields().find(x => x.name === name)); progress(); store();
  });
  $('#wipe').addEventListener('click', () => {
    if (!confirm('Стереть всё, что введено в анкету?')) return;
    for (const k in V) delete V[k]; for (const k in Q) delete Q[k]; try { sessionStorage.removeItem(KEY); } catch (e) {}
    $('#consent').checked = false; build(); scrollTo(0, 0); say('Анкета очищена');
  });

  /* ---------- разделы сбоку ---------- */
  const toc = $('#toc'), tb = $('#tocB');
  const menu = v => { toc.classList.toggle('is-open', v); tb.setAttribute('aria-expanded', v); };
  tb.addEventListener('click', () => menu(!toc.classList.contains('is-open')));
  document.addEventListener('click', e => { if (!toc.contains(e.target)) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && toc.classList.contains('is-open')) { menu(false); tb.focus(); } });
  $('#tocO').addEventListener('click', e => { if (e.target.closest('a')) menu(false); });
  let cur = null, tick = false;
  function spy() {
    tick = false; if (!T) return; let s = null;
    // активен раздел, который стоит у верхней кромки под шапкой: короткие разделы иначе перескакивают
    const line = (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 104) + 32;
    for (const x of $$('#groups .g, #gq')) if (x.getBoundingClientRect().top <= line) s = x;
    if (innerHeight + scrollY > document.documentElement.scrollHeight - 60) s = $('#gq');
    if (s === cur) return; cur = s;
    $$('#tocO a').forEach(a => { const on = !!s && a.hash === '#' + s.id; a.classList.toggle('is-on', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
    $('#tocT').textContent = s ? $('h2', s).textContent.replace(/^(\d+)/, '$1. ') : 'Разделы анкеты';
  }
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(spy); } }, { passive: true });

  /* ---------- копия ответов: для печати и для показа письма ---------- */
  function copyHtml() {
    const gs = T.groups.map(g => { const r = g.fields.filter(f => (V[f.name] || '').trim()).map(f => `<div><dt>${esc(f.label)}</dt><dd>${esc(V[f.name].trim())}</dd></div>`).join(''); return r ? `<section><h3>${esc(g.title)}</h3><dl>${r}</dl></section>` : ''; }).join('');
    const qs = T.questions.map((q, i) => { const a = Q[q.id] || {}; return `<div><dt>${i + 1}. ${esc(q.text)}</dt><dd>${a.v === 'yes' ? 'Да. ' + esc((a.d || '').trim()) : 'Нет'}</dd></div>`; }).join('');
    return `<h2 class="copy-t">${esc(T.title)}</h2>${gs}<section><h3>Вопросы</h3><dl>${qs}</dl></section>`;
  }
  function finish(kind, r) {
    const done = $('#done'); $('#copy').innerHTML = copyHtml(); form.hidden = true; done.hidden = false; $('#demo').hidden = true;
    if (kind === 'sent') {
      $('#doneT').textContent = 'Анкета отправлена';
      $('#doneL').innerHTML = `Спасибо! Ваша анкета была успешно отправлена, наши менеджеры скоро вам перезвонят. Номер анкеты <b>${esc(r.id)}</b>, ${esc(r.time)} по московскому времени.`;
      $('#back').hidden = true; done.classList.remove('is-demo');
      for (const k in V) delete V[k]; for (const k in Q) delete Q[k]; try { sessionStorage.removeItem(KEY); } catch (e) {}
    } else {
      $('#doneT').textContent = 'Так анкета придёт на почту компании';
      $('#doneL').textContent = 'Это демонстрация: письмо не отправлено. На рабочем сайте после этой кнопки компания получит письмо с такими данными, а вы увидите номер анкеты.';
      $('#back').hidden = false; done.classList.add('is-demo');
    }
    done.focus({ preventScroll: true }); scrollTo(0, 0);
  }
  $('#prn').addEventListener('click', () => print());
  $('#back').addEventListener('click', () => { $('#done').hidden = true; form.hidden = false; $('#demo').hidden = false; $('#send').scrollIntoView({ block: 'center' }); });

  /* ---------- отправка ---------- */
  const start = async () => { try { const r = await fetch('api/anketa.php?start=1', { cache: 'no-store' }); const j = await r.json(); if (j && j.ok && j.ready) { token = j.t; return true; } } catch (e) {} return false; };
  const err = html => { const b = $('#err'); b.innerHTML = html; b.hidden = !html; if (html) b.scrollIntoView({ block: 'center' }); };
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (!T) return;
    tried = true; markAll(); progress(); err('');
    const badF = fields().filter(f => !fDone(f)), badQ = T.questions.filter(q => !qDone(q)), n = badF.length + badQ.length;
    if (n) {
      const el = badF.length ? $(`#f-${badF[0].name}`) : $(`.qq[data-q="${badQ[0].id}"] input`);
      $('#err').innerHTML = `Осталось заполнить: ${n} ${plural(n, 'поле', 'поля', 'полей')}. Они подсвечены, в списке разделов видно, где именно.`; $('#err').hidden = false;
      el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }); return;
    }
    if (!$('#consent').checked) { $('#ckE').hidden = false; $('#ckL').classList.add('is-bad'); $('#consent').focus(); return; }
    if (!backend) return finish('demo');
    const btn = $('#send'), label = $('span', btn); btn.disabled = true; label.textContent = 'Отправляем…';
    const body = () => JSON.stringify({ type, t: token, consent: true, company_site: form.company_site.value, fields: Object.fromEntries(fields().map(f => [f.name, V[f.name] || ''])), answers: Q });
    const post = async () => { try { const r = await fetch('api/anketa.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body() }); return await r.json(); } catch (e) { return { ok: false, code: 'net' }; } };
    let r = await post();
    if (!r.ok && (r.code === 'token' || r.code === 'expired') && await start()) r = await post();   // страница была открыта долго: берём свежий ключ и повторяем
    if (!r.ok && r.code === 'fast') { await new Promise(x => setTimeout(x, 8000)); r = await post(); }
    btn.disabled = false; label.textContent = 'Отправить анкету';
    if (r.ok) return finish('sent', r);
    if (r.code === 'fields') { markAll(); return err('Сайт не принял анкету: заполнены не все поля. Проверьте подсвеченные и отправьте ещё раз.'); }
    const call = ` Телефон: ${TEL}. Всё введённое осталось на странице.`;
    err(r.code === 'net' ? 'Нет связи с сайтом. Проверьте интернет и нажмите «Отправить анкету» ещё раз.' + call
      : esc(r.msg || 'Произошла ошибка отправки вашей анкеты. Не перезагружайте страницу, свяжитесь с нами по телефону.') + call);
  });

  /* ---------- запуск ---------- */
  (async () => {
    try { SCH = await (await fetch('assets/data/anketa.json', { cache: 'no-cache' })).json(); } catch (e) {}
    if (!SCH || !SCH.types) { const n = document.createElement('p'); n.className = 'an-note'; n.innerHTML = `Не удалось загрузить анкету. Обновите страницу или позвоните нам: ${TEL}.`; form.before(n); return; }
    for (const k of ['ip', 'ul']) { const t = SCH.types[k], n = t.groups.reduce((a, g) => a + g.fields.length, 0); $(k === 'ip' ? '#whoIp' : '#whoUl').textContent = `${n} ${plural(n, 'поле', 'поля', 'полей')} и ${t.questions.length} вопроса`; }
    backend = await start(); $('#demo').hidden = backend;
    restore(); form.hidden = false;
    if (SCH.types[type]) { form.elements.type.value = type; build(); } else type = '';
  })();
})();
