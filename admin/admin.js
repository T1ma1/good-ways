/* Редактор документов: оферта, приложения, правила */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const CSRF = document.body.dataset.csrf;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clone = x => JSON.parse(JSON.stringify(x));
  const toast = $('#toast'); let tt;
  const say = t => { toast.textContent = t; toast.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('is-on'), 2600); };

  const S = { pub: null, cur: null, published: null, history: [], broken: [], check: null, draftTime: null, busy: false };

  async function api(a, body, raw) {
    const o = { method: body === undefined ? 'GET' : 'POST', headers: { 'X-GW-CSRF': CSRF }, credentials: 'same-origin' };
    if (raw) o.body = body; else if (body !== undefined) { o.body = JSON.stringify(body); o.headers['Content-Type'] = 'application/json'; }
    let r, j;
    try { r = await fetch('?a=' + a, o); } catch (e) { return { ok: false, err: ['Нет связи с сайтом. Проверьте интернет и повторите.'] }; }
    try { j = await r.json(); } catch (e) { return { ok: false, err: ['Сайт ответил не так, как ожидалось (код ' + r.status + ').'] }; }
    if (r.status === 401) { say('Сессия закончилась, войдите снова'); setTimeout(() => location.reload(), 1200); }
    return j;
  }

  /* ---------- вкладки ---------- */
  const tabs = $$('#tabs button'), panes = $$('.tab');
  const show = id => {
    tabs.forEach(b => b.dataset.tab === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    panes.forEach(p => p.hidden = p.dataset.pane !== id);
    $('#bar').hidden = id === 'history' || id === 'access';
    scrollTo(0, 0);
  };
  tabs.forEach(b => b.addEventListener('click', () => show(b.dataset.tab)));

  /* ---------- поля ---------- */
  const F = { txt: $('#txt'), lead: $('#lead'), updated: $('#updated'), prTxt: $('#prTxt'), prH1: $('#prH1'), prLead: $('#prLead') };
  const fill = () => {
    const c = S.cur;
    F.txt.value = c.oferta; F.lead.value = c.site.oferta.lead; F.updated.value = c.site.oferta.updated;
    F.prTxt.value = c.pravila; F.prH1.value = c.site.pravila.h1; F.prLead.value = c.site.pravila.lead;
    rows('forms'); rows('quick');
    $('#pdfNow').textContent = S.pub.site.oferta.pdf ? 'Сейчас на сайте есть файл PDF.' : 'Сейчас файла нет, на сайте стоит кнопка печати.';
  };
  const read = () => {
    const c = S.cur;
    c.oferta = F.txt.value.replace(/\r\n?/g, '\n'); c.site.oferta.lead = F.lead.value.trim(); c.site.oferta.updated = F.updated.value.trim();
    c.pravila = F.prTxt.value.replace(/\r\n?/g, '\n'); c.site.pravila.h1 = F.prH1.value.trim(); c.site.pravila.lead = F.prLead.value.trim();
  };
  const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`; };
  $('#today').addEventListener('click', () => { F.updated.value = today(); changed(); });

  /* ---------- строки: бланки и быстрые ссылки ---------- */
  const COLS = { forms: [['title', 'Название', 'Заявка на разовое оказание услуг'], ['note', 'Подпись', 'Приложение №1, версия 1'], ['url', 'Ссылка на файл', 'https://']], quick: [['title', 'Название', 'Сдача документов после рейса'], ['ref', 'Пункт или раздел', '5.1.32']] };
  function rows(kind) {
    const box = $('#' + kind), list = S.cur.site[kind];
    box.innerHTML = list.map((r, i) => `<div class="re re-${kind}" data-i="${i}">${COLS[kind].map(([k, l, ph]) => `<label class="f"><span>${l}</span><input type="text" data-k="${k}" value="${esc(r[k] || '')}" placeholder="${esc(ph)}"></label>`).join('')}<div class="re-a"><button type="button" data-mv="-1" aria-label="Выше" ${i ? '' : 'disabled'}>↑</button><button type="button" data-mv="1" aria-label="Ниже" ${i < list.length - 1 ? '' : 'disabled'}>↓</button><button type="button" data-rm aria-label="Удалить строку">Удалить</button></div></div>`).join('') || '<p class="mute">Пока пусто.</p>';
  }
  for (const kind of ['forms', 'quick']) {
    const box = $('#' + kind);
    box.addEventListener('input', e => { const el = e.target.closest('input'); if (!el) return; S.cur.site[kind][+el.closest('.re').dataset.i][el.dataset.k] = el.value.trim(); changed(); });
    box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const i = +b.closest('.re').dataset.i, list = S.cur.site[kind];
      if (b.dataset.rm !== undefined) list.splice(i, 1); else { const j = i + +b.dataset.mv; [list[i], list[j]] = [list[j], list[i]]; }
      rows(kind); changed();
    });
  }
  $$('[data-add]').forEach(b => b.addEventListener('click', () => { const k = b.dataset.add; S.cur.site[k].push(k === 'forms' ? { title: '', note: '', url: '' } : { title: '', ref: '' }); rows(k); $$('#' + k + ' .re').pop().querySelector('input').focus(); changed(); }));

  /* ---------- вставка из Word: таблицы в строки с « | » ---------- */
  const BLOCK = 'p,div,li,table,h1,h2,h3,h4,h5,h6,blockquote,ul,ol,section,article,tr';
  function fromHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html'), out = [];
    doc.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
    // одиночный неразрывный пробел (в суммах) остаётся, а набивка из нескольких пробелов после номера или маркера Word сжимается
    const clean = s => s.replace(/[\t\r \u00a0]{2,}|[\t\r ]/g, ' ').replace(/^[\s\u00a0]+|[\s\u00a0]+$/g, '').replace(/^[·•▪o§\uf0b7\uf0a7\uf0d8][ \u00a0]+(?=\S)/, '- ');
    const para = el => el.textContent.split('\n').map(clean).filter(Boolean);
    const leaves = el => el.querySelector(BLOCK) ? [...el.querySelectorAll(BLOCK)].filter(x => !x.querySelector(BLOCK)).flatMap(para) : para(el);
    const walk = el => {
      for (const n of el.children) {
        if (n.tagName === 'TABLE') {
          for (const tr of n.querySelectorAll('tr')) {
            const cells = [...tr.children].filter(c => /^T[DH]$/.test(c.tagName)).map(c => leaves(c).join(' // '));
            if (cells.some(Boolean)) out.push(cells.join(' | '));
          }
          out.push('');
        } else if (/^(STYLE|SCRIPT|META|LINK|TITLE)$/.test(n.tagName)) continue;
        else if (n.querySelector(BLOCK)) walk(n);
        else out.push(...para(n));
      }
    };
    walk(doc.body);
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  for (const ta of [F.txt, F.prTxt]) ta.addEventListener('paste', e => {
    const html = e.clipboardData && e.clipboardData.getData('text/html');
    if (!html || !/<table|mso-|class="?Mso/i.test(html)) return;
    const text = fromHtml(html); if (!text) return;
    e.preventDefault(); ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end'); changed();
    if (/ \| /.test(text)) say('Таблицы из Word вставлены строками с разделителем « | »');
  });

  /* ---------- изменения, черновик, проверка ---------- */
  let tC, tD, pend = false;
  const isDirty = () => JSON.stringify(S.cur) !== JSON.stringify(S.pub) || !!$('#pdf').files.length;
  function changed() {
    read(); pend = true; bar();
    clearTimeout(tC); tC = setTimeout(check, 700);
    clearTimeout(tD); tD = setTimeout(saveDraft, 2500);
  }
  Object.values(F).forEach(el => el.addEventListener('input', changed));
  async function saveDraft() {
    if (JSON.stringify(S.cur) === JSON.stringify(S.pub)) { await api('draft_reset', {}); pend = false; S.draftTime = null; return bar(); }
    const r = await api('draft', S.cur); pend = !r.ok; if (r.ok) S.draftTime = 'сейчас'; bar();
  }
  addEventListener('beforeunload', e => { if (pend) { e.preventDefault(); e.returnValue = ''; } });

  const list = (a, n = 30) => a.slice(0, n).join(', ') + (a.length > n ? ` и ещё ${a.length - n}` : '');
  function diffText(d, other) {
    const p = [];
    if (d.changed.length) p.push(`<li><b>Изменены пункты:</b> ${list(d.changed)}</li>`);
    if (d.added.length) p.push(`<li><b>Добавлены пункты:</b> ${list(d.added)}</li>`);
    if (d.removed.length) p.push(`<li><b>Удалены пункты:</b> ${list(d.removed)}</li>`);
    if (d.titles.length) p.push(`<li><b>Изменены названия разделов:</b> ${list(d.titles)}</li>`);
    if (d.pre) p.push('<li><b>Изменено вступление</b></li>');
    const s = S.cur.site.oferta, o = S.pub.site.oferta;
    if (s.lead !== o.lead) p.push('<li><b>Изменена строка под заголовком</b></li>');
    if (s.updated !== o.updated) p.push(`<li><b>Дата обновления:</b> ${esc(o.updated)} → ${esc(s.updated)}</li>`);
    if (other) p.push('<li><b>Изменены приложения, быстрые ссылки или правила</b></li>');
    if ($('#pdf').files.length) p.push('<li><b>Новый файл PDF</b></li>');
    return p.join('');
  }
  let seq = 0;
  async function check() {
    const my = ++seq, r = await api('check', S.cur); if (my !== seq) return;
    if (!r.ok) { $('#check').innerHTML = `<h2>Проверка</h2><p class="bad">${esc((r.err || ['Не удалось проверить'])[0])}</p>`; return; }
    S.check = r; const d = diffText(r.diff, r.other);
    $('#check').innerHTML = `<h2>Проверка</h2>
      <p class="stat"><b>${r.stats.sections}</b> разделов · <b>${r.stats.clauses}</b> пунктов</p>
      ${r.err.length ? `<ul class="errs">${r.err.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
      <h3>Отличия от редакции на сайте</h3>
      ${d ? `<ul class="diff">${d}</ul>` : '<p class="mute">Отличий нет.</p>'}
      <h3>Замечания${r.warn.length ? ` · ${r.warn.length}` : ''}</h3>
      ${r.warn.length ? `<ul class="warn">${r.warn.map(w => `<li>${w.line ? `<button type="button" class="tl" data-line="${w.line}">Строка ${w.line}</button> ` : ''}${esc(w.msg)}</li>`).join('')}</ul><p class="mute">Замечания не мешают публикации, но их стоит посмотреть.</p>` : '<p class="ok">Нумерация и ссылки на пункты в порядке.</p>'}`;
    bar();
  }
  // переход к строке текста: высоту считаем по копии текста той же ширины, иначе длинные абзацы сбивают прокрутку
  $('#check').addEventListener('click', e => {
    const b = e.target.closest('[data-line]'); if (!b) return; const ta = F.txt, ls = ta.value.split('\n'), n = +b.dataset.line;
    let pos = 0; for (let i = 0; i < n - 1; i++) pos += ls[i].length + 1;
    const m = document.createElement('div'), cs = getComputedStyle(ta);
    m.style.cssText = `position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;box-sizing:border-box;width:${ta.clientWidth}px;font:${cs.font};line-height:${cs.lineHeight};padding:${cs.padding};letter-spacing:${cs.letterSpacing}`;
    m.textContent = ta.value.slice(0, pos); document.body.append(m); const y = m.scrollHeight; m.remove();
    ta.focus(); ta.setSelectionRange(pos, pos + (ls[n - 1] || '').length); ta.scrollTop = Math.max(0, y - ta.clientHeight / 3);
    ta.scrollIntoView({ block: 'nearest' });
  });

  function bar() {
    const dirty = isDirty(), err = S.check && S.check.err.length;
    $('#barT').textContent = S.busy ? 'Публикуем…' : !dirty ? 'На сайте стоит именно этот текст.' : err ? 'Есть ошибки, публикация недоступна.' : pend ? 'Есть изменения. Сохраняем черновик…' : 'Есть неопубликованные изменения. Черновик сохранён.';
    $('#pub').disabled = !dirty || !!err || S.busy || !S.check;
    $('#reset').hidden = !dirty;
  }
  $('#pdf').addEventListener('change', () => { const f = $('#pdf').files[0]; $('#pdfL').textContent = f ? f.name : 'Загрузить PDF новой редакции'; bar(); if (S.check) check(); });
  $('#reset').addEventListener('click', async () => {
    if (!confirm('Убрать все неопубликованные правки и вернуть текст, который сейчас на сайте?')) return;
    S.cur = clone(S.pub); $('#pdf').value = ''; $('#pdfL').textContent = 'Загрузить PDF новой редакции'; fill(); clearTimeout(tD); await api('draft_reset', {}); pend = false; check(); bar(); say('Возвращён текст с сайта');
  });

  /* ---------- предпросмотр и публикация ---------- */
  $$('[data-preview]').forEach(b => b.addEventListener('click', () => { read(); const f = $('#pvF'); f.which.value = b.dataset.preview; f.payload.value = JSON.stringify(S.cur); f.submit(); }));
  const dlg = $('#dlg');
  $('#pub').addEventListener('click', async () => {
    read(); clearTimeout(tC); await check(); if (!S.check || S.check.err.length) return;
    const d = S.check.diff, textChanged = !d.same, hasPdf = !!$('#pdf').files.length, notes = [];
    if (textChanged && S.cur.site.oferta.updated === S.pub.site.oferta.updated) notes.push('Текст договора изменён, а дата обновления прежняя: ' + S.pub.site.oferta.updated + '.');
    if (textChanged && !hasPdf && S.pub.site.oferta.pdf) notes.push('Старый PDF не совпадает с новым текстом, поэтому он будет снят. На сайте появится кнопка «Распечатать или сохранить в PDF».');
    if (S.check.warn.length) notes.push('В проверке есть замечания: ' + S.check.warn.length + '.');
    $('#dlgB').innerHTML = `<p>Изменения появятся на сайте сразу.</p><ul class="diff">${diffText(d, S.check.other)}</ul>${notes.length ? `<ul class="warn">${notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}`;
    dlg.showModal();
  });
  $('#dlgNo').addEventListener('click', () => dlg.close());
  $('#dlgYes').addEventListener('click', async () => {
    dlg.close(); S.busy = true; bar();
    const fd = new FormData(), f = $('#pdf').files[0];
    fd.append('payload', JSON.stringify(S.cur));
    fd.append('pdf_mode', f ? 'upload' : (!S.check.diff.same && S.pub.site.oferta.pdf ? 'remove' : 'keep'));
    if (f) fd.append('pdf', f);
    const r = await api('publish', fd, true); S.busy = false;
    if (!r.ok) { bar(); return alert((r.err || ['Не удалось опубликовать']).join('\n')); }
    S.pub = r.content; S.cur = clone(r.content); S.published = r.published; S.history = r.history; S.broken = []; pend = false; clearTimeout(tD);
    $('#pdf').value = ''; $('#pdfL').textContent = 'Загрузить PDF новой редакции';
    fill(); head(); hist(); await check(); bar(); say('Опубликовано. Новая редакция уже на сайте');
  });

  /* ---------- шапка, история, пароль ---------- */
  const when = t => t ? t.replace(/^(\d{4})-(\d\d)-(\d\d) (\d\d:\d\d).*/, '$3.$2.$1 в $4') : '';
  function head() {
    const p = S.published;
    $('#now').textContent = `Сейчас на сайте: редакция от ${S.pub.site.oferta.updated}` + (p ? `, опубликована ${when(p.time)}.` : '. Через редактор её ещё не меняли.');
    const n = [];
    if (S.broken.length) n.push(`<div class="note bad"><p><b>Страницы на сайте не совпадают с опубликованной редакцией:</b> ${esc(S.broken.join(', '))}. Так бывает, если файлы сайта заливали заново.</p><button type="button" class="btn" id="fix"><span>Восстановить</span></button></div>`);
    if (S.draftTime) n.push(`<div class="note"><p><b>Открыт черновик</b>${S.draftTime === 'сейчас' ? '' : ' от ' + when(S.draftTime)}. На сайте его пока нет.</p></div>`);
    $('#notes').innerHTML = n.join('');
    const fx = $('#fix'); if (fx) fx.addEventListener('click', async () => { const r = await api('rebuild', {}); S.broken = r.broken || []; head(); say(r.ok ? 'Страницы восстановлены' : 'Не удалось записать страницы'); });
  }
  function hist() {
    $('#hist').innerHTML = S.history.map((h, i) => {
      const d = h.diff, bits = d ? [d.changed.length && `изменено пунктов: ${d.changed.length}`, d.added.length && `добавлено: ${d.added.length}`, d.removed.length && `удалено: ${d.removed.length}`].filter(Boolean).join(', ') : '';
      return `<li><div><b>Редакция от ${esc(h.updated || '')}</b><span>Опубликована ${when(h.time)}${i === 0 && S.published ? ' · сейчас на сайте' : ''}</span>${h.note ? `<span>${esc(h.note)}</span>` : ''}${bits ? `<span>${bits}</span>` : ''}</div><div class="hist-a"><button type="button" class="tl" data-open="${h.id}">Открыть в редакторе</button><a class="tl" href="?a=rev&amp;dl=1&amp;id=${h.id}">Скачать текст</a></div></li>`;
    }).join('') || '<li class="mute">Через редактор ещё ничего не публиковали. Первая же публикация сохранит сюда и нынешний текст.</li>';
  }
  $('#hist').addEventListener('click', async e => {
    const b = e.target.closest('[data-open]'); if (!b) return;
    if (isDirty() && !confirm('В редакторе есть неопубликованные правки. Заменить их текстом этой редакции?')) return;
    const r = await api('rev&id=' + b.dataset.open); if (!r.ok) return say('Не удалось открыть редакцию');
    S.cur = { oferta: r.content.oferta, pravila: r.content.pravila, site: Object.assign(clone(S.pub.site), { oferta: Object.assign(clone(r.content.site.oferta), { pdf: S.pub.site.oferta.pdf }), pravila: r.content.site.pravila, forms: r.content.site.forms, quick: r.content.site.quick }) };
    fill(); show('oferta'); changed(); say('Редакция открыта. На сайт она попадёт после публикации');
  });
  $('#pwF').addEventListener('submit', async e => {
    e.preventDefault(); const r = await api('password', { old: $('#pwOld').value, new: $('#pwNew').value });
    if (!r.ok) return alert((r.err || ['Не удалось сменить пароль'])[0]); e.target.reset(); say('Пароль изменён');
  });

  /* ---------- запуск ---------- */
  (async () => {
    const r = await api('state'); if (!r.ok) { $('#now').textContent = (r.err || ['Не удалось загрузить'])[0]; return; }
    S.pub = r.content; S.published = r.published; S.history = r.history; S.broken = r.broken;
    const d = r.draft;
    if (d && d.site) { S.cur = { oferta: d.oferta, pravila: d.pravila, site: d.site }; S.draftTime = d.time; } else S.cur = clone(S.pub);
    if (JSON.stringify(S.cur) === JSON.stringify(S.pub)) S.draftTime = null;
    fill(); head(); hist(); await check(); bar();
  })();
})();
