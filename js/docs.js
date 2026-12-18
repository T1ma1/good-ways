/* Раздел «Партнёрам»: содержание, поиск по договору, копирование реквизитов */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const toast = $('#toast'); let tt;
  const say = t => { toast.textContent = t; toast.classList.add('is-on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('is-on'), 1900); };
  const copy = async t => {
    try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
    // запасной путь: без https браузер не даёт доступ к буферу
    const a = document.createElement('textarea'); a.value = t; a.setAttribute('readonly', ''); a.style.cssText = 'position:fixed;top:0;opacity:0';
    document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); return ok;
  };

  /* ---------- реквизиты ---------- */
  $$('.rq button').forEach(b => b.addEventListener('click', async () => {
    const r = b.closest('.rq'), ok = await copy(b.dataset.copy);
    if (!ok) return say('Не получилось скопировать, выделите текст вручную');
    $$('.rq.is-ok').forEach(x => { x.classList.remove('is-ok'); $('button span', x).textContent = 'Скопировать'; });
    r.classList.add('is-ok'); $('span', b).textContent = 'Скопировано'; say($('dt', r).textContent + ': скопировано');
    clearTimeout(r.t); r.t = setTimeout(() => { r.classList.remove('is-ok'); $('span', b).textContent = 'Скопировать'; }, 2200);
  }));
  const all = $('#all');
  if (all) all.addEventListener('click', async () => {
    const t = $$('.rqs section').map(s => $$('.rq', s).map(r => `${$('dt', r).textContent}: ${$('dd', r).textContent}`).join('\n')).join('\n\n');
    say(await copy(t) ? 'Все реквизиты скопированы' : 'Не получилось скопировать, выделите текст вручную');
  });

  // если PDF этой редакции нет, вместо скачивания стоит кнопка печати: браузер сам сохраняет страницу в PDF
  $$('[data-print]').forEach(b => b.addEventListener('click', () => print()));

  /* ---------- договор ---------- */
  const txt = $('#txt'); if (!txt) return;
  const toc = $('#toc'), tb = $('#tocB'), links = $$('#tocL a'), secs = $$('section', txt);
  const menu = v => { toc.classList.toggle('is-open', v); tb.setAttribute('aria-expanded', v); };
  tb.addEventListener('click', () => menu(!toc.classList.contains('is-open')));
  document.addEventListener('click', e => { if (!toc.contains(e.target)) menu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && toc.classList.contains('is-open')) { menu(false); tb.focus(); } });
  links.forEach(a => a.addEventListener('click', () => menu(false)));
  let cur = null, tick = false;
  const spy = () => {
    tick = false; let s = null;
    for (const x of secs) if (x.getBoundingClientRect().top < innerHeight * .35) s = x;
    if (innerHeight + scrollY > document.documentElement.scrollHeight - 80) s = secs[secs.length - 1];
    if (s === cur) return; cur = s;
    links.forEach(a => { const on = !!s && a.hash === '#' + s.id; a.classList.toggle('is-on', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
    $('#tocT').textContent = s ? $('h2', s).textContent.replace(/^(\d+)/, '$1. ') : 'Содержание';
    const on = links.find(a => a.classList.contains('is-on')), nav = $('#tocL');
    if (on && nav.scrollHeight > nav.clientHeight) nav.scrollTop = on.offsetTop - nav.clientHeight / 2;
  };
  addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(spy); } }, { passive: true }); spy();

  // пункт, на который перешли по ссылке, подсвечивается
  const hit = () => { const el = /^#p[\d-]+$/.test(location.hash) && $(location.hash); if (!el) return; el.classList.remove('is-hit'); void el.offsetWidth; el.classList.add('is-hit'); };
  addEventListener('hashchange', hit); hit();
  txt.addEventListener('click', async e => {
    const n = e.target.closest('.c .n'); if (!n) return;
    if (await copy(n.href)) say(`Ссылка на пункт ${n.textContent} скопирована`);
  });

  /* ---------- поиск по тексту ---------- */
  const q = $('#q'), out = $('#qn'), next = $('#qx'), prev = $('#qp'), form = $('#find'); let marks = [], at = -1, deb;
  const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/ /g, ' ');
  const clear = () => { marks.forEach(m => { const p = m.parentNode; if (p) { p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); } }); marks = []; at = -1; };
  const go = i => {
    if (!marks.length) return; if (marks[at]) marks[at].classList.remove('on');
    at = (i + marks.length) % marks.length; marks[at].classList.add('on');
    const y = marks[at].getBoundingClientRect().top + scrollY - innerHeight * .42;
    scrollTo({ top: y, behavior: 'instant' }); out.textContent = `${at + 1} из ${marks.length}`;
  };
  const find = () => {
    clear(); const s = norm(q.value.trim()); form.classList.toggle('is-busy', q.value !== '');
    if (s.length < 2) { out.textContent = ''; next.hidden = prev.hidden = true; return; }
    const w = document.createTreeWalker(txt, NodeFilter.SHOW_TEXT), nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
    for (let n of nodes) {
      let i; while ((i = norm(n.data).indexOf(s)) >= 0) { const m = document.createElement('mark'), r = n.splitText(i); n = r.splitText(s.length); m.textContent = r.data; r.replaceWith(m); marks.push(m); }
    }
    next.hidden = prev.hidden = !marks.length;
    if (!marks.length) { out.textContent = 'Нет'; return; }
    const from = marks.findIndex(m => m.getBoundingClientRect().top > 120); go(from < 0 ? 0 : from);
  };
  q.addEventListener('input', () => { clearTimeout(deb); deb = setTimeout(find, 220); });
  form.addEventListener('submit', e => { e.preventDefault(); clearTimeout(deb); if (!marks.length) find(); else go(at + 1); });
  prev.addEventListener('click', () => go(at - 1));
  q.addEventListener('keydown', e => { if (e.key === 'Escape') { q.value = ''; find(); } });
})();
