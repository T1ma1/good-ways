/* GOOD WAYS — подбор перевозки: пять вопросов → заявка письмом на почту компании (api/zayavka.php). Без PHP открывается почтовая программа. Без библиотек. */
(() => {
  'use strict';
  const WA = '79036224808';                 // ← WhatsApp: запасной путь
  const MAIL = 'info@good-ways.ru';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const wz = $('#wz'); if (!wz) return;

  /* ---------- города: название, широта, долгота, страна (если не Россия). Порядок = важность подписи ---------- */
  const CITIES = `Москва 55.75 37.62|Санкт-Петербург 59.94 30.31|Новосибирск 55.03 82.92|Екатеринбург 56.84 60.61|Казань 55.79 49.11|Нижний Новгород 56.33 44.00|Краснодар 45.04 38.98|Ростов-на-Дону 47.23 39.72|Самара 53.20 50.15|Воронеж 51.67 39.21|Челябинск 55.16 61.40|Красноярск 56.01 92.87|Уфа 54.74 55.97|Омск 54.99 73.37|Пермь 58.01 56.25|Волгоград 48.71 44.51|Минск 53.90 27.56 Беларусь|Алматы 43.24 76.89 Казахстан|Астана 51.17 71.43 Казахстан|Ташкент 41.31 69.24 Узбекистан|Бишкек 42.87 74.59 Киргизия|Душанбе 38.56 68.77 Таджикистан|Ереван 40.18 44.51 Армения|Баку 40.41 49.87 Азербайджан|Иркутск 52.29 104.28|Хабаровск 48.48 135.08|Владивосток 43.12 131.89|Тюмень 57.15 65.53|Саратов 51.53 46.03|Тула 54.19 37.62|Ярославль 57.63 39.87|Тверь 56.86 35.91|Рязань 54.63 39.74|Владимир 56.13 40.41|Калуга 54.51 36.26|Смоленск 54.78 32.05|Брянск 53.24 34.37|Белгород 50.60 36.59|Курск 51.73 36.19|Липецк 52.61 39.59|Тамбов 52.72 41.45|Орёл 52.97 36.07|Иваново 57.00 40.97|Кострома 57.77 40.93|Махачкала 42.98 47.50|Ставрополь 45.04 41.97|Астрахань 46.35 48.04|Оренбург 51.77 55.10|Пенза 53.20 45.00|Ульяновск 54.31 48.40|Ижевск 56.85 53.20|Киров 58.60 49.66|Чебоксары 56.13 47.25|Саранск 54.18 45.18|Йошкар-Ола 56.63 47.89|Вологда 59.22 39.88|Архангельск 64.54 40.54|Мурманск 68.97 33.08|Петрозаводск 61.79 34.36|Псков 57.82 28.33|Великий Новгород 58.52 31.27|Калининград 54.71 20.51|Сыктывкар 61.67 50.84|Сургут 61.25 73.40|Ханты-Мансийск 61.00 69.00|Нижневартовск 60.94 76.55|Курган 55.44 65.34|Магнитогорск 53.41 58.98|Томск 56.48 84.95|Кемерово 55.35 86.09|Новокузнецк 53.76 87.11|Барнаул 53.35 83.78|Абакан 53.72 91.44|Улан-Удэ 51.83 107.61|Чита 52.03 113.50|Благовещенск 50.29 127.53|Якутск 62.03 129.73|Сочи 43.60 39.73|Новороссийск 44.72 37.77|Пятигорск 44.04 43.06|Владикавказ 43.02 44.68|Грозный 43.32 45.69|Нальчик 43.49 43.61|Черкесск 44.23 42.05|Майкоп 44.61 40.10|Элиста 46.31 44.27|Дербент 42.06 48.29|Хасавюрт 43.25 46.59|Минеральные Воды 44.21 43.14|Таганрог 47.24 38.90|Шахты 47.71 40.22|Волгодонск 47.51 42.15|Армавир 45.00 41.12|Анапа 44.89 37.32|Туапсе 44.10 39.08|Тольятти 53.51 49.42|Набережные Челны 55.74 52.41|Нижнекамск 55.64 51.82|Альметьевск 54.90 52.30|Стерлитамак 53.63 55.95|Орск 51.23 58.48|Нижний Тагил 57.91 59.98|Череповец 59.13 37.90|Рыбинск 58.05 38.83|Старый Оскол 51.30 37.84|Елец 52.62 38.50|Муром 55.58 42.05|Арзамас 55.39 43.82|Дзержинск 56.24 43.46|Ковров 56.36 41.32|Новомосковск 54.01 38.29|Обнинск 55.10 36.61|Вязьма 55.21 34.30|Великие Луки 56.34 30.53|Выборг 60.71 28.75|Пушкино 56.01 37.85|Сергиев Посад 56.30 38.13|Подольск 55.43 37.55|Серпухов 54.92 37.41|Коломна 55.08 38.78|Клин 56.33 36.73|Домодедово 55.44 37.77|Ногинск 55.86 38.44|Балашов 51.55 43.17|Камышин 50.08 45.40|Сызрань 53.16 48.47|Бугульма 54.54 52.80|Миасс 55.05 60.11|Тобольск 58.20 68.25|Ишим 56.11 69.49|Братск 56.15 101.63|Гомель 52.43 31.00 Беларусь|Витебск 55.19 30.20 Беларусь|Могилёв 53.90 30.33 Беларусь|Брест 52.10 23.73 Беларусь|Гродно 53.68 23.83 Беларусь|Шымкент 42.32 69.59 Казахстан|Караганда 49.80 73.10 Казахстан|Актобе 50.28 57.17 Казахстан|Уральск 51.23 51.37 Казахстан|Атырау 47.11 51.92 Казахстан|Костанай 53.21 63.63 Казахстан|Павлодар 52.29 76.97 Казахстан|Семей 50.41 80.23 Казахстан|Самарканд 39.65 66.96 Узбекистан|Бухара 39.77 64.42 Узбекистан|Андижан 40.78 72.34 Узбекистан|Ош 40.51 72.80 Киргизия|Худжанд 40.28 69.62 Таджикистан|Гюмри 40.79 43.85 Армения|Гянджа 40.68 46.36 Азербайджан|Ашхабад 37.96 58.33 Туркмения|Кишинёв 47.01 28.86 Молдавия`
    .split('|').map(s => {
      const m = s.match(/^(.+?) (-?[\d.]+) (-?[\d.]+)(?: (.+))?$/);
      const lat = +m[2], lon = +m[3];
      return { n: m[1], c: m[4] || '', x: lon, y: -Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) * 180 / Math.PI };
    });
  const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/^г\.?\s+/, '').replace(/\s+/g, ' ').trim();
  const KEY = new Map(CITIES.map(c => [norm(c.n), c]));
  [['спб', 'Санкт-Петербург'], ['питер', 'Санкт-Петербург'], ['мск', 'Москва'], ['ростов', 'Ростов-на-Дону'], ['нижний', 'Нижний Новгород'], ['екб', 'Екатеринбург']].forEach(([a, b]) => KEY.set(a, KEY.get(norm(b))));
  const find = s => KEY.get(norm(s || '')) || null;
  // постоянные маршруты компании: Москва ⇄ областные центры ЦФО (со старого сайта)
  const CFO = ['Белгород', 'Владимир', 'Брянск', 'Воронеж', 'Иваново', 'Калуга', 'Кострома', 'Курск', 'Липецк', 'Орёл', 'Рязань', 'Смоленск', 'Тамбов', 'Тверь', 'Тула', 'Ярославль'];

  /* ---------- данные ---------- */
  const CARGO = { tnp: 'товары народного потребления', cold: 'скоропортящийся груз', prom: 'промышленный груз', big: 'крупногабаритный груз' };
  const BODY = {
    ref:   { n: 'Рефрижераторный автопоезд', s: '33 паллеты, 86 м³, режим от −20 до\u00a0+20\u00a0°C', cap: 33 },
    tent:  { n: 'Тентованный автопоезд',     s: '33 паллеты, 90 м³, погрузка с любой стороны', cap: 33 },
    iso:   { n: 'Изотермический кузов',      s: '15–18 паллет, 36–45 м³', cap: 18 },
    tentk: { n: 'Тентованный кузов',         s: '15–18 паллет, 36–45 м³', cap: 18 }
  };
  const WHEN = { asap: 'срочно, сегодня или завтра', week: 'на этой неделе', date: '', reg: 'регулярные рейсы', ask: 'пока узнаю цену' };
  const S = { from: '', to: '', cargo: '', detail: '', temp: -18, mode: 'pal', pal: 12, ton: 5, dim: {}, body: '', when: '', date: '', ins: false, name: '', note: '', phone: '', step: 1, max: 1 };
  let tok = '', live = null;   // ключ формы и признак, что сервер принимает заявки
  const SAVE = ['from', 'to', 'cargo', 'detail', 'temp', 'mode', 'pal', 'ton', 'dim', 'body', 'when', 'date', 'ins', 'step', 'max'];
  try { const o = JSON.parse(sessionStorage.getItem('gw-trip') || 'null'); if (o) SAVE.forEach(k => { if (o[k] !== undefined) S[k] = o[k]; }); } catch (e) {}
  const save = () => { try { sessionStorage.setItem('gw-trip', JSON.stringify(Object.fromEntries(SAVE.map(k => [k, S[k]])))); } catch (e) {} };

  const tTxt = v => (v < 0 ? '−' + -v : v > 0 ? '+' + v : '0') + '\u00a0°C';
  const num = v => String(v).replace('.', ',');
  const plural = (n, a, b, c) => { const d = n % 10, h = n % 100; return h > 10 && h < 20 ? c : d === 1 ? a : d > 1 && d < 5 ? b : c; };
  const palW = n => plural(n, 'паллета', 'паллеты', 'паллет');
  function auto() {
    if (S.cargo === 'cold') return 'ref';                       // заданный режим держит рефрижератор
    if (S.cargo === 'big' || S.mode === 'dim') return 'tent';
    const small = S.mode === 'pal' ? S.pal <= 18 : S.mode === 'ton' ? S.ton <= 10 : false;
    return small ? (S.cargo === 'prom' ? 'tentk' : 'iso') : 'tent';
  }
  const body = () => S.body || auto();
  const cars = () => S.mode === 'pal' ? Math.ceil(S.pal / BODY[body()].cap) : S.mode === 'ton' ? Math.ceil(S.ton / 20) : 1;
  const amount = () => {
    if (S.mode === 'pal') return S.pal >= 66 ? '66 паллет или больше' : S.pal + ' ' + palW(S.pal);
    if (S.mode === 'ton') return S.ton >= 40 ? '40 т или больше' : num(S.ton) + ' т';
    if (S.mode === 'dim') {
      const d = S.dim, sz = [d.L, d.W, d.H].some(Boolean) ? [d.L, d.W, d.H].map(v => v || '?').join(' × ') + ' м' : '';
      return [sz, d.T ? d.T + ' т' : ''].filter(Boolean).join(', ') || 'размеры уточню';
    }
    return 'пока не знаю';
  };
  const whenTxt = () => S.when === 'date' ? (S.date ? S.date.split('-').reverse().join('.') : 'дату уточню') : WHEN[S.when] || '';

  function message() {
    const L = ['Здравствуйте! Заявка на перевозку с сайта Good Ways', ''];
    L.push('Маршрут: ' + (S.from || '—') + ' → ' + (S.to || '—'));
    if (S.cargo) L.push('Груз: ' + CARGO[S.cargo] + (S.detail ? ' (' + S.detail + ')' : ''));
    if (S.cargo === 'cold') L.push('Температура: ' + tTxt(S.temp));
    L.push('Объём: ' + amount());
    L.push('Кузов: ' + BODY[body()].n.toLowerCase() + (S.body ? '' : ' (предварительно)'));
    if (S.when) L.push('Когда: ' + whenTxt());
    if (S.ins) L.push('Страхование груза: да');
    if (S.phone) L.push('Телефон: ' + S.phone);
    if (S.name) L.push('Имя: ' + S.name);
    if (S.note) L.push('Комментарий: ' + S.note);
    return L.join('\n');
  }

  /* ---------- карта ---------- */
  const cv = $('#wzMap'), cx = cv.getContext('2d');
  const map = (() => {
    let W = 0, H = 0, dpr = 1, vis = false, raf = 0, t0 = 0, settled = 1, hover = null, routeT = 0, gone = 0;
    const cam = { x: 66, y: -66, s: 5 }, a = { ...cam }, b = { ...cam };
    const wide = () => { const s = Math.min(W / 96, H / 38); return { x: 64, y: -65, s }; };
    const near = c => ({ x: c.x, y: c.y, s: Math.min(W, H) / 11 });
    function target() {
      const f = find(S.from), t = find(S.to);
      if (f && t && f !== t) {
        const padX = Math.min(90, W * .17), top = H < 300 ? 88 : 124, bot = H < 300 ? 44 : 60;
        const dx = Math.max(Math.abs(f.x - t.x), .6), dy = Math.max(Math.abs(f.y - t.y), .6), arc = dx * .12;
        const s = Math.min((W - padX * 2) / dx, (H - top - bot) / (dy + arc), 60);
        return { x: (f.x + t.x) / 2, y: (f.y + t.y) / 2 - ((top - bot) / 2) / s - arc / 2, s };
      }
      return f || t ? near(f || t) : wide();
    }
    function go(instant) {
      Object.assign(a, cam); Object.assign(b, target());
      routeT = 0; gone = 0;
      if (instant || RM) { Object.assign(cam, b); settled = 1; routeT = 1; draw(performance.now()); } else { settled = 0; t0 = performance.now(); }
      run();
    }
    const px = c => [(c.x - cam.x) * cam.s + W / 2, (c.y - cam.y) * cam.s + H / 2];
    const ctrl = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy) || 1, k = Math.min(l * .2, 80); let nx = dy / l, ny = -dx / l; if (ny > 0) { nx = -nx; ny = -ny; } return [(p[0] + q[0]) / 2 + nx * k, (p[1] + q[1]) / 2 + ny * k]; };
    const bez = (p, c, q, t) => { const u = 1 - t; return [u * u * p[0] + 2 * u * t * c[0] + t * t * q[0], u * u * p[1] + 2 * u * t * c[1] + t * t * q[1]]; };
    function pin(p, big) {
      cx.beginPath(); cx.arc(p[0], p[1], big ? 7 : 5, 0, 7); cx.fillStyle = '#fff'; cx.fill();
      cx.beginPath(); cx.arc(p[0], p[1], big ? 3.4 : 2.4, 0, 7); cx.fillStyle = '#003399'; cx.fill();
    }
    function draw(now) {
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
      const f = find(S.from), t = find(S.to), both = f && t && f !== t;
      // сетка параллелей и меридианов
      const st = cam.s > 30 ? 2 : cam.s > 12 ? 5 : 10;
      cx.strokeStyle = 'rgba(255,255,255,.055)'; cx.lineWidth = 1; cx.beginPath();
      for (let x = Math.ceil((cam.x - W / 2 / cam.s) / st) * st; x < cam.x + W / 2 / cam.s; x += st) { const X = Math.round((x - cam.x) * cam.s + W / 2) + .5; cx.moveTo(X, 0); cx.lineTo(X, H); }
      for (let y = Math.ceil((cam.y - H / 2 / cam.s) / st) * st; y < cam.y + H / 2 / cam.s; y += st) { const Y = Math.round((y - cam.y) * cam.s + H / 2) + .5; cx.moveTo(0, Y); cx.lineTo(W, Y); }
      cx.stroke();
      const R = cam.s < 9 ? 1.7 : 2.4, boxes = [], pts = [];
      const P = f && px(f), Q = t && px(t);
      // место под подписи маршрута и заголовок карты — занято
      boxes.push([0, 0, Math.min(W, 380), 78]);
      if (both) { const C = ctrl(P, Q); for (let i = 0; i <= 26; i++) { const p = bez(P, C, Q, i / 26); boxes.push([p[0] - 9, p[1] - 9, p[0] + 9, p[1] + 9]); } }
      [[f, P], [t, Q]].forEach(([c, p]) => { if (c) boxes.push([p[0] - 60, p[1] - 34, p[0] + 60, p[1] + 34]); });
      CITIES.forEach(c => {
        const p = px(c); if (p[0] < -20 || p[1] < -20 || p[0] > W + 20 || p[1] > H + 20) return;
        pts.push([c, p]);
        if (c === f || c === t) return;
        cx.beginPath(); cx.arc(p[0], p[1], c === hover ? 5 : R, 0, 7); cx.fillStyle = c === hover ? '#fff' : 'rgba(255,255,255,.5)'; cx.fill();
      });
      cx.font = '500 12px Onest, sans-serif'; cx.textBaseline = 'middle';
      cx.globalAlpha = settled;
      let left = W < 480 ? 7 : 16;
      pts.forEach(([c, p]) => {
        if (c === f || c === t || (left <= 0 && c !== hover)) return;
        const w = c.w || (c.w = cx.measureText(c.n).width), bx = [p[0] - 4, p[1] - 9, p[0] + 14 + w, p[1] + 9];
        if (bx[2] > W - 4 || bx[3] > H - 4 || (c !== hover && boxes.some(o => bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1]))) return;
        boxes.push(bx); left--;
        cx.fillStyle = c === hover ? '#fff' : 'rgba(255,255,255,.62)'; cx.fillText(c.n, p[0] + 9, p[1] + .5);
      });
      cx.globalAlpha = 1;
      if (both) {
        const C = ctrl(P, Q), k = RM ? 1 : routeT;
        cx.lineCap = 'round'; cx.lineWidth = 2; cx.setLineDash([2, 7]); cx.strokeStyle = 'rgba(255,255,255,.38)';
        cx.beginPath(); cx.moveTo(...P); cx.quadraticCurveTo(...C, ...Q); cx.stroke(); cx.setLineDash([]);
        if (k > 0) {
          cx.strokeStyle = '#E9A868'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(...P);
          for (let i = 1; i <= 40; i++) cx.lineTo(...bez(P, C, Q, k * i / 40)); cx.stroke();
        }
        pin(P, 1); pin(Q, 1);
        const len = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
        if (len > 70) {
          const u = k < 1 ? k : RM ? .5 : (now / Math.max(2600, len * 11)) % 1, e = k < 1 ? u : u * u * (3 - 2 * u);
          const p = bez(P, C, Q, e), q = bez(P, C, Q, Math.min(1, e + .01)), o = bez(P, C, Q, Math.max(0, e - .01));
          cx.save(); cx.translate(p[0], p[1]); cx.rotate(Math.atan2(q[1] - o[1], q[0] - o[0]));
          cx.fillStyle = '#fff'; cx.strokeStyle = '#0B2460'; cx.lineWidth = 1.5;
          cx.beginPath(); cx.roundRect(-17, -6.500, 22, 13, 2); cx.fill(); cx.stroke();
          cx.fillStyle = '#E9A868'; cx.beginPath(); cx.roundRect(6.500, -5.500, 9, 11, 3); cx.fill(); cx.stroke(); cx.restore();
        }
        label(f, P, P[1] >= Q[1] ? 1 : -1); label(t, Q, P[1] >= Q[1] ? -1 : 1);
      } else if (f || t) {
        const p = P || Q;
        if (!RM) { const u = (now % 2600) / 2600; cx.beginPath(); cx.arc(p[0], p[1], 7 + u * 34, 0, 7); cx.strokeStyle = `rgba(255,255,255,${.4 * (1 - u)})`; cx.lineWidth = 1.2; cx.stroke(); }
        pin(p, 1); label(f || t, p, 1);
      }
    }
    function label(c, p, side) {
      cx.font = '600 16px "Inter Tight", sans-serif'; cx.textAlign = 'center';
      const w = cx.measureText(c.n).width / 2 + 8, x = clamp(p[0], w, W - w), y = p[1] + side * 23;
      cx.lineJoin = 'round'; cx.lineWidth = 5; cx.strokeStyle = '#0B2460'; cx.strokeText(c.n, x, y); cx.fillStyle = '#fff'; cx.fillText(c.n, x, y); cx.textAlign = 'left';
    }
    function tick(now) {
      raf = 0;
      if (settled < 1) {
        const k = clamp((now - t0) / 1100, 0, 1), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        cam.s = Math.exp(lerp(Math.log(a.s), Math.log(b.s), e)); cam.x = lerp(a.x, b.x, e); cam.y = lerp(a.y, b.y, e);
        settled = k;
        if (k === 1) t0 = now;
      } else if (routeT < 1) routeT = clamp((now - t0) / 900, 0, 1);
      draw(now); run();
    }
    function run() { if (!raf && vis && !RM && (settled < 1 || find(S.from) || find(S.to))) raf = requestAnimationFrame(tick); }
    function size() {
      const r = cv.getBoundingClientRect(); if (!r.width) return;
      if (Math.abs(r.width - W) < 1 && Math.abs(r.height - H) < 1) return;
      W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr;
      Object.assign(cam, target()); Object.assign(b, cam); settled = 1; draw(performance.now());
    }
    new ResizeObserver(size).observe(cv);
    new IntersectionObserver(([e]) => { vis = e.isIntersecting; run(); }).observe(cv);
    if (document.fonts) document.fonts.ready.then(() => { CITIES.forEach(c => { c.w = 0; }); draw(performance.now()); });
    const hit = e => {
      const r = cv.getBoundingClientRect(), X = e.clientX - r.left, Y = e.clientY - r.top; let best = null, bd = 20;
      CITIES.forEach(c => { const p = px(c), d = Math.hypot(p[0] - X, p[1] - Y); if (d < bd) { bd = d; best = c; } });
      return best;
    };
    cv.addEventListener('pointermove', e => { if (S.step !== 1) return; const h = hit(e); if (h !== hover) { hover = h; cv.style.cursor = h ? 'pointer' : ''; draw(performance.now()); } });
    cv.addEventListener('pointerleave', () => { hover = null; draw(performance.now()); });
    cv.addEventListener('click', e => {
      if (S.step !== 1) return; const c = hit(e); if (!c) return;
      hover = null;
      if (!S.from || c.n === S.from) setCity('from', c.n); else setCity('to', c.n);
    });
    return { go, size };
  })();

  /* ---------- машина: вид сбоку, груз виден сквозь борт ---------- */
  const tr = $('#wzTruck');
  let trBody = '', trCargo = '';
  function cell(x, y, w, h, i) {
    const k = S.cargo, s = `style="--i:${i}"`;
    if (k === 'cold') return `<g class="bx" ${s}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#CFE3F5"/><path d="M${x + w / 2} ${y + 5}v${h - 10}M${x + w / 2 - 6} ${y + h / 2 - 4}l12 8M${x + w / 2 - 6} ${y + h / 2 + 4}l12-8" stroke="#4C7FB4" stroke-width="1.400"/></g>`;
    if (k === 'prom') return `<g class="bx" ${s}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#B9C1CC"/><circle cx="${x + w / 2}" cy="${y + h / 2}" r="6" fill="none" stroke="#5B6675" stroke-width="1.600"/><circle cx="${x + w / 2}" cy="${y + h / 2}" r="1.800" fill="#5B6675"/></g>`;
    return `<g class="bx" ${s}><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#DDBB8A"/><path d="M${x + w / 2} ${y}v${h * .42}M${x} ${y + h * .1}h${w}" stroke="#A57B43" stroke-width="1.400"/></g>`;
  }
  function buildTruck(enter) {
    const t = body(), B = BODY[t], cols = B.cap / 3, cw = 35, ch = 28, g = 3, pad = 7;
    const bw = cols * (cw + g) - g + pad * 2, bh = 3 * (ch + g) - g + pad * 2, x0 = (640 - bw - 108) / 2, y0 = 22, fl = y0 + bh;
    let cells = '';
    if (S.cargo === 'big') {
      const w = bw * .62, x = x0 + (bw - w) / 2, y = y0 + 22, h = bh - 22 - pad;
      cells = `<g class="bx" style="--i:0"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#DDBB8A"/><path d="M${x} ${y + h / 2}h${w}M${x + w * .25} ${y}v${h}M${x + w * .5} ${y}v${h}M${x + w * .75} ${y}v${h}" stroke="#A57B43" stroke-width="2"/></g>`;
    } else for (let c = 0; c < cols; c++) for (let r = 0; r < 3; r++) cells += cell(x0 + pad + (cols - 1 - c) * (cw + g), fl - pad - ch - r * (ch + g), cw, ch, c * 3 + r);
    const ribs = t === 'tent' || t === 'tentk' ? `<path class="t-rib" d="${Array.from({ length: Math.round(bw / 42) - 1 }, (_, i) => `M${x0 + (i + 1) * bw / Math.round(bw / 42)} ${y0 + 12}V${fl - 4}`).join('')}"/><path class="t-cur" d="M${x0} ${y0 + 12}${`q${bw / 24} 8 ${bw / 12} 0`.repeat(12)}"/>` : `<rect class="t-ins" x="${x0 + 3.500}" y="${y0 + 3.500}" width="${bw - 7}" height="${bh - 7}" rx="3"/>`;
    const unit = t === 'ref' ? `<rect class="t-unit" x="${x0 + bw}" y="${y0 + 8}" width="11" height="42" rx="2"/><path class="t-vent" d="M${x0 + bw + 3} ${y0 + 16}h5M${x0 + bw + 3} ${y0 + 22}h5M${x0 + bw + 3} ${y0 + 28}h5"/>` : '';
    const cx0 = x0 + bw + 16, wh = x => `<g transform="translate(${x} ${fl + 24})"><circle class="t-tire" r="15"/><circle class="t-rim" r="7"/><path class="t-spk" d="M0-7V7M-7 0H7"/></g>`;
    const long = B.cap === 33, axles = long ? [x0 + 42, x0 + 78, x0 + 114, x0 + bw - 14, cx0 + 62] : [x0 + 46, x0 + 82, cx0 + 60];
    tr.innerHTML = `<path class="t-road" d="M0 ${fl + 40}H640"/><g class="t-all"><rect class="t-box" x="${x0}" y="${y0}" width="${bw}" height="${bh}" rx="4"/>${cells}${ribs}${unit}
      <path class="t-frame" d="M${x0 + 4} ${fl + 6}H${cx0 + 84}"/>
      <path class="t-cab" d="M${cx0} ${fl + 8}V${y0 + 30}q0-8 8-8h44q12 0 16 11l12 33q4 4 4 12v${bh - 78 + 8}Z"/>
      <path class="t-glass" d="M${cx0 + 38} ${y0 + 36}h15q5 0 7 5l9 26h-31Z"/>
      <path class="t-door" d="M${cx0 + 33} ${y0 + 32}V${fl + 4}M${cx0 + 36} ${y0 + 72}h7"/><rect class="t-lamp" x="${cx0 + 76}" y="${fl - 9}" width="8" height="10" rx="2"/><path class="t-bump" d="M${cx0 + 66} ${fl + 8}H${cx0 + 87}"/><use class="t-mark" href="#gw-mark" x="${cx0 + 6}" y="${y0 + 42}" width="22" height="22.600"/>
      ${axles.map(wh).join('')}</g>`;
    trBody = t; trCargo = S.cargo;
    tr.dataset.body = t;
    if (enter && !RM) { tr.classList.remove('is-in'); void tr.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => tr.classList.add('is-in'))); setTimeout(() => tr.classList.add('is-in'), 120); } else tr.classList.add('is-in');
  }
  function paintTruck() {
    if (body() !== trBody) buildTruck(true); else if (S.cargo !== trCargo) buildTruck(false);
    const cap = BODY[body()].cap, n = cars(), show = S.step >= 3;
    let k = 0;
    if (show) {
      if (S.mode === 'pal') k = n > 1 ? 1 : S.pal / cap;
      else if (S.mode === 'ton') k = n > 1 ? 1 : S.ton / 20;
      else k = .5;
    } else if (S.cargo) k = S.cargo === 'big' ? 1 : .34;
    const on = S.cargo === 'big' ? (S.cargo ? 1 : 0) : Math.round(k * cap);
    $$('.bx', tr).forEach((e, i) => { e.classList.toggle('is-on', i < on); e.classList.toggle('is-ask', show && S.mode === 'idk'); });
    tr.style.setProperty('--tint', S.cargo === 'cold' ? (S.temp <= 0 ? `rgba(150,200,245,${.1 + .22 * -S.temp / 20})` : `rgba(240,190,130,${.08 + .16 * S.temp / 20})`) : 'rgba(255,255,255,.07)');
    $('#wzBody').textContent = S.cargo || S.body ? BODY[body()].n : 'Кузов подберём под груз';
    $('#wzLoad').textContent = !show ? (S.cargo === 'cold' ? tTxt(S.temp) : '') : n > 1 ? 'Понадобится ' + n + ' ' + plural(n, 'машина', 'машины', 'машин') : S.mode === 'pal' ? S.pal + ' из ' + cap : S.mode === 'ton' ? num(S.ton) + ' т' : '';
  }

  /* ---------- поля городов: подсказки и синхронизация (первый экран ⇄ подбор) ---------- */
  const inputs = $$('[data-city]');
  let uid = 0;
  function setCity(k, v, src) {
    const c = find(v); S[k] = c ? c.n : v.trim();
    inputs.forEach(i => { if (i.dataset.city === k && i !== src) i.value = S[k]; });
    $('#wzErr').hidden = true; inputs.forEach(i => { if (i.dataset.city === k) i.closest('.cb').classList.remove('is-bad'); });
    upd(); map.go();
  }
  inputs.forEach(inp => {
    const box = inp.closest('.cb'), ul = document.createElement('ul'); ul.className = 'cb-l'; ul.id = 'cbl' + (++uid); ul.setAttribute('role', 'listbox'); ul.hidden = true; box.appendChild(ul);
    inp.setAttribute('aria-controls', ul.id);
    let cur = -1, list = [];
    const other = () => S[inp.dataset.city === 'from' ? 'to' : 'from'];
    const close = () => { ul.hidden = true; cur = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); };
    const mark = i => { cur = i; [...ul.children].forEach((li, k) => li.setAttribute('aria-selected', String(k === i))); if (i >= 0) inp.setAttribute('aria-activedescendant', ul.children[i].id); };
    function open() {
      const q = norm(inp.value), ex = norm(other() || '');
      const pool = CITIES.filter(c => norm(c.n) !== ex);
      list = q ? pool.filter(c => norm(c.n).startsWith(q)).concat(pool.filter(c => !norm(c.n).startsWith(q) && norm(c.n).split(/[\s-]/).some(w => w.startsWith(q)))).slice(0, 6)
               : (inp.dataset.city === 'from' || ex !== 'москва' ? ['Москва', 'Санкт-Петербург', 'Казань', 'Краснодар', 'Воронеж', 'Минск'] : ['Тула', 'Воронеж', 'Ярославль', 'Казань', 'Краснодар', 'Минск']).map(find).filter(c => norm(c.n) !== ex);
      if (!list.length || (list.length === 1 && norm(list[0].n) === q)) { close(); return; }
      ul.innerHTML = list.map((c, i) => `<li role="option" id="${ul.id}-${i}" aria-selected="false"><b>${c.n}</b>${c.c ? `<span>${c.c}</span>` : CFO.includes(c.n) ? '<span>постоянный маршрут</span>' : ''}</li>`).join('');
      ul.hidden = false; cur = -1; inp.setAttribute('aria-expanded', 'true');
    }
    const pick = i => { inp.value = list[i].n; close(); setCity(inp.dataset.city, list[i].n, inp); };
    inp.addEventListener('focus', () => { inp.select(); open(); });
    inp.addEventListener('click', () => { if (ul.hidden) open(); });
    inp.addEventListener('input', () => { open(); if (find(inp.value)) setCity(inp.dataset.city, inp.value, inp); });
    inp.addEventListener('blur', () => { close(); if (inp.value.trim() !== S[inp.dataset.city]) setCity(inp.dataset.city, inp.value); });
    ul.addEventListener('pointerdown', e => e.preventDefault());           // не терять фокус до выбора
    ul.addEventListener('click', e => {
      const li = e.target.closest('li'); if (!li) return;
      pick([...ul.children].indexOf(li));
      // ведём дальше: выбрали «Откуда» — сразу открываем «Куда»
      const nx = inputs.find(i => i.dataset.city === 'to' && i.form === inp.form);
      if (inp.dataset.city === 'from' && !S.to) nx.focus(); else inp.blur();
    });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (ul.hidden) open(); if (list.length) mark((cur + (e.key === 'ArrowDown' ? 1 : cur < 0 ? 0 : -1) + list.length) % list.length); }
      else if (e.key === 'Enter' && !ul.hidden && cur >= 0) { e.preventDefault(); pick(cur); }
      else if (e.key === 'Escape' && !ul.hidden) { e.stopPropagation(); close(); }
    });
  });
  $('#wSwap').addEventListener('click', e => { const f = S.from; S.from = S.to; S.to = f; e.currentTarget.classList.toggle('is-flip'); inputs.forEach(i => { i.value = S[i.dataset.city]; }); upd(); map.go(); });
  const pop = $('#wPop');
  [['Москва', 'Воронеж'], ['Москва', 'Тула'], ['Ярославль', 'Москва'], ['Белгород', 'Москва']].forEach(([f, t]) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = f + ' → ' + t;
    b.addEventListener('click', () => { setCity('from', f); setCity('to', t); }); pop.appendChild(b);
  });

  /* ---------- вопросы ---------- */
  const form = $('#wzForm'), err = $('#wzErr'), steps = $$('.wz-step', form), navB = $$('#wzNav button'), next = $('#wzNext'), back = $('#wzBack');
  const radio = (n, v) => { const r = form.querySelector(`input[name=${n}][value="${v}"]`); if (r) r.checked = true; };

  function upd() {
    // реплики «продавца»: только факты со старого сайта
    const f = find(S.from), t = find(S.to), cfo = (S.from === 'Москва' && CFO.includes(S.to)) || (S.to === 'Москва' && CFO.includes(S.from));
    $('#say1').textContent = !S.from || !S.to ? '' : cfo ? 'Это наш постоянный маршрут, ездим в обе стороны.' : (f && f.c) || (t && t.c) ? 'Возим по странам СНГ. Маршрут посчитаем под вашу задачу.' : 'Возим по всей России. Маршрут посчитаем под вашу задачу.';
    $('#say2').textContent = { '': '', tnp: 'Это основной профиль компании.', cold: 'У всех водителей медкнижки, санобработка кузовов подтверждена документами.', prom: 'Подберём машину под вес и объём, от 5 до 20 тонн.', big: 'Тентованный автопоезд грузится с любой стороны.' }[S.cargo];
    $('#say4').textContent = { '': '', asap: 'Срочную доставку организуем. Напишите точку загрузки в комментарии.', reg: 'Для постоянных рейсов условия обсудим отдельно.' }[S.when] ?? 'Рейс контролируем круглосуточно, машину видно по спутниковой навигации.';
    // карта
    $('#wzRoute').textContent = S.from && S.to ? S.from + ' → ' + S.to : S.from ? S.from + ' → куда?' : S.to ? 'Откуда? → ' + S.to : 'Куда едем?';
    $('#wzRouteSub').textContent = S.from && S.to ? (f && t ? (cfo ? 'Постоянный маршрут' : 'Маршрут под заказ') : 'Нет на схеме, но логист найдёт по названию') : 'Выберите города в форме или прямо на карте';
    $('.wz-map').classList.toggle('has-route', !!(S.from && S.to));
    // груз
    $('#moreTemp').hidden = S.cargo !== 'cold';
    $('#wTempOut').textContent = tTxt(S.temp); $('#wTemp').value = S.temp; $('#wTemp').setAttribute('aria-valuetext', tTxt(S.temp));
    $$('#wTempP button').forEach(b => b.classList.toggle('is-on', +b.dataset.t === S.temp));
    // объём
    const isN = S.mode === 'pal' || S.mode === 'ton', r = $('#qRange');
    $('#qtyNum').hidden = !isN; $('#qtyDim').hidden = S.mode !== 'dim'; $('#qtyIdk').hidden = S.mode !== 'idk';
    if (isN) {
      const p = S.mode === 'pal';
      r.min = p ? 1 : .5; r.max = p ? 66 : 40; r.step = p ? 1 : .5; r.value = p ? S.pal : S.ton;
      r.style.setProperty('--k', (r.value - r.min) / (r.max - r.min));
      $('#qOut').textContent = p ? (S.pal >= 66 ? '66+' : S.pal) : (S.ton >= 40 ? '40+' : num(S.ton)); $('#qUnit').textContent = p ? palW(S.pal) : 'тонн';
      r.setAttribute('aria-valuetext', amount());
      $('#qScale').innerHTML = (p ? (innerWidth < 600 ? [[18, '18'], [33, '33'], [66, '66']] : [[18, '18, кузов'], [33, '33, автопоезд'], [66, '66']]) : [[20, '20 т, автопоезд'], [40, '40 т']]).map(([v, s]) => `<span style="--p:${(v - r.min) / (r.max - r.min)}">${s}</span>`).join('');
    }
    const b = body(), n = cars();
    $('#recName').textContent = BODY[b].n + (n > 1 ? ' × ' + n : '');
    $('#recWhy').textContent = BODY[b].s + (S.body ? '' : '. Точную машину подтвердит логист');
    $('#recAlt').innerHTML = Object.entries(BODY).map(([k, v]) => `<button type="button" data-b="${k}" class="${k === b ? 'is-on' : ''}">${v.n}</button>`).join('');
    // срок
    $('#moreDate').hidden = S.when !== 'date';
    $('#dateSmall').textContent = S.when === 'date' && S.date ? whenTxt() : 'укажите день';
    // заявка
    const msg = message();
    $('#waText').textContent = msg;
    $('#waBtn').href = 'https://wa.me/' + WA + '?text=' + encodeURIComponent(msg);
    // шаги
    navB.forEach((btn, i) => { const k = i + 1; btn.disabled = k > S.max; btn.classList.toggle('is-done', k < S.step || (k < S.max && k !== S.step)); if (k === S.step) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current'); });
    paintTruck(); page(); save();
  }
  // остальная страница помнит рейс
  function page() {
    const on = S.from && S.to;
    $('#finH').textContent = on ? S.from + ' → ' + S.to : 'Скажите, что и куда везти';
    $('#finP').textContent = on ? [S.cargo ? CARGO[S.cargo] : '', S.max > 3 ? amount() : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) || 'Маршрут есть. Осталось рассказать про груз.' : 'Пять вопросов, и заявка будет у логиста.';
    $('#finBtn').textContent = on ? (S.max === 5 ? 'Проверить и отправить' : 'Продолжить заявку') : 'Рассчитать перевозку';
    const mb = $('#mbarT'); if (mb) mb.innerHTML = on ? 'Продолжить<span class="mbar-x">&nbsp;заявку</span>' : 'Рассчитать<span class="mbar-x">&nbsp;доставку</span>';
  }
  function fail(msg, el) { err.textContent = msg; err.hidden = false; if (el) { el.closest('.cb')?.classList.add('is-bad'); el.focus(); } return false; }
  function check(k) {
    err.hidden = true;
    if (k === 1) {
      if (S.from.length < 2) return fail('Напишите, откуда забрать груз.', $('#wFrom'));
      if (S.to.length < 2) return fail('Напишите, куда везти груз.', $('#wTo'));
      if (norm(S.from) === norm(S.to)) return fail('Откуда и куда — один и тот же город. Проверьте маршрут.', $('#wTo'));
    }
    if (k === 2 && !S.cargo) return fail('Выберите вид груза, от него зависит машина.', form.cargo[0]);
    if (k === 4 && !S.when) return fail('Выберите срок. Если точной даты нет, нажмите «Пока узнаю цену».', form.when[0]);
    return true;
  }
  function goStep(k, quiet) {
    k = clamp(k, 1, 5); S.step = k; S.max = Math.max(S.max, k); err.hidden = true;
    wz.dataset.step = k;
    steps.forEach(s => { const on = +s.dataset.step === k; s.hidden = !on; s.classList.toggle('is-on', on); });
    back.hidden = k === 1; next.hidden = k === 5; $('#wzDone').hidden = true; wz.classList.remove('is-sent'); $('#sendBtn').hidden = false; if (k === 5 && live === null) start();
    upd(); requestAnimationFrame(() => map.size());
    if (!quiet) {
      $('h3', steps[k - 1]).focus({ preventScroll: true });
      const top = wz.getBoundingClientRect().top; if (top < 0 || top > innerHeight * .5 || (innerWidth < 900 && Math.abs(top - 84) > 30)) scrollTo({ top: scrollY + top - 84, behavior: RM ? 'auto' : 'smooth' });
    }
  }
  form.addEventListener('submit', e => { e.preventDefault(); if (S.step < 5) { document.activeElement?.blur?.(); if (check(S.step)) goStep(S.step + 1); } });
  back.addEventListener('click', () => goStep(S.step - 1));
  navB.forEach(b => b.addEventListener('click', () => { const k = +b.dataset.go; if (k > S.step) for (let i = S.step; i < k; i++) if (!check(i)) return; goStep(k); }));

  form.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'cargo') { S.cargo = t.value; if (S.cargo === 'big') { S.mode = 'dim'; radio('mode', 'dim'); } else if (S.mode === 'dim') { S.mode = 'pal'; radio('mode', 'pal'); } if (S.cargo === 'cold' || (S.cargo === 'big' && S.body && BODY[S.body].cap === 18)) S.body = ''; }   // выбранный в автопарке кузов сохраняем, если он подходит грузу
    else if (t.name === 'mode') S.mode = t.value;
    else if (t.name === 'when') { S.when = t.value; if (t.value === 'date') setTimeout(() => $('#wDate').focus(), 0); }
    else if (t.id === 'wDate') S.date = t.value;
    else if (t.id === 'wIns') S.ins = t.checked;
    else return;
    err.hidden = true; upd();
  });
  const bind = (id, fn) => $(id).addEventListener('input', e => { fn(e.target.value); upd(); });
  bind('#wDetail', v => { S.detail = v.trim(); }); bind('#wName', v => { S.name = v.trim(); }); bind('#wNote', v => { S.note = v.trim(); }); bind('#wPhone', v => { S.phone = v.trim(); });
  bind('#wTemp', v => { S.temp = +v; });
  bind('#qRange', v => { S[S.mode === 'ton' ? 'ton' : 'pal'] = +v; });
  [['#dL', 'L'], ['#dW', 'W'], ['#dH', 'H'], ['#dT', 'T']].forEach(([id, k]) => bind(id, v => { S.dim[k] = v.replace(/[^\d.,]/g, '').replace('.', ','); }));
  const bump = d => { if (S.mode === 'ton') S.ton = clamp(S.ton + d * .5, .5, 40); else S.pal = clamp(S.pal + d, 1, 66); upd(); };
  $('#qMinus').addEventListener('click', () => bump(-1)); $('#qPlus').addEventListener('click', () => bump(1));
  $('#wTempP').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.temp = +b.dataset.t; upd(); } });
  $('#recAlt').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.body = b.dataset.b === auto() ? '' : b.dataset.b; upd(); } });
  const d0 = new Date(); $('#wDate').min = new Date(d0 - d0.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

  /* ---------- отправка ---------- */
  const agreed = e => { if ($('#wAgree').checked) return true; e.preventDefault(); fail('Отметьте согласие на обработку персональных данных.'); $('#wAgree').focus(); return false; };
  const done = html => { const d = $('#wzDone'); d.innerHTML = html; d.hidden = false; wz.classList.add('is-sent'); d.focus({ preventScroll: true }); };
  $('#waBtn').addEventListener('click', e => { if (!agreed(e)) return; done('<b>Заявка открыта в WhatsApp.</b> Нажмите там «Отправить», и она придёт логисту.'); });
  // ключ формы берём заранее, на пятом шаге: по нему же понятно, принимает ли сервер заявки
  async function start() { try { const j = await (await fetch('api/zayavka.php?start=1', { cache: 'no-store' })).json(); live = !!(j && j.ok && j.ready); tok = live ? j.t : ''; } catch (x) { live = false; } return live; }
  const post = async () => { try { return await (await fetch('api/zayavka.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: tok, consent: true, company_site: $('#wSite').value, from: S.from, to: S.to, phone: S.phone, text: message() }) })).json(); } catch (x) { return { ok: false, code: 'net' }; } };
  $('#sendBtn').addEventListener('click', async e => {
    const b = e.currentTarget, lab = $('span', b);
    if ((S.phone || '').replace(/\D/g, '').length < 7) { fail('Укажите телефон, по которому логист сможет перезвонить.'); $('#wPhone').focus(); return; }
    if (!agreed(e)) return;
    err.hidden = true; b.disabled = true; lab.textContent = 'Отправляем…';
    if (live === null) await start();
    if (!live) {   // сервер заявки не принимает (нет PHP или почта не настроена): открываем письмо в почтовой программе
      b.disabled = false; lab.textContent = 'Отправить заявку';
      location.href = 'mailto:' + MAIL + '?subject=' + encodeURIComponent('Заявка на перевозку: ' + S.from + ' → ' + S.to) + '&body=' + encodeURIComponent(message());
      return done('<b>Заявка открыта в почтовой программе.</b> Нажмите там «Отправить», и она придёт логисту. Если письмо не открылось, скопируйте текст или позвоните.');
    }
    let r = await post();
    if (!r.ok && (r.code === 'token' || r.code === 'expired') && await start()) r = await post();
    if (!r.ok && r.code === 'fast') { await new Promise(x => setTimeout(x, 4000)); r = await post(); }
    b.disabled = false; lab.textContent = 'Отправить заявку';
    if (r.ok) { b.hidden = true; $('#wPhone').value = ''; S.phone = ''; return done('<b>Заявка отправлена.</b> Номер ' + r.id + ', ' + r.time + ' по московскому времени. Логист перезвонит по указанному телефону.'); }
    fail(r.code === 'net' ? 'Нет связи с сайтом. Проверьте интернет и нажмите ещё раз. Или позвоните: 8 800 775-06-05.' : (r.msg || 'Заявка не отправилась. Позвоните нам: 8 800 775-06-05.'));
  });
  $('#wAgree').addEventListener('change', () => { err.hidden = true; });
  $('#waCopy').addEventListener('click', async e => {
    const b = e.currentTarget; let ok = false;
    try { await navigator.clipboard.writeText(message()); ok = true; } catch (x) { const r = document.createRange(); r.selectNodeContents($('#waText')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand('copy'); } catch (y) {} }
    b.textContent = ok ? 'Скопировано' : 'Текст выделен'; setTimeout(() => { b.textContent = 'скопировать текст'; }, 2200);
  });

  /* ---------- входы в подбор со всей страницы ---------- */
  const first = () => S.from.length < 2 || S.to.length < 2 ? 1 : !S.cargo ? 2 : S.max < 3 ? 3 : 0;
  const enter = k => { goStep(k || first() || S.max); const el = $('#calc'); scrollTo({ top: scrollY + wz.getBoundingClientRect().top - (innerWidth < 900 ? 76 : 96), behavior: RM || Math.abs(el.getBoundingClientRect().top) > innerHeight * 3 ? 'instant' : 'smooth' }); };
  $('#hrt').addEventListener('submit', e => { e.preventDefault(); document.activeElement?.blur?.(); if (!S.from || !S.to) { $(S.from ? '#hTo' : '#hFrom').focus(); return; } if (!check(1)) { enter(1); return; } enter(S.max > 1 ? 0 : 2); });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href="#calc"]'); if (!a || a.classList.contains('scroll-hint')) return;
    e.preventDefault();
    if (a.dataset.cargo) { S.cargo = a.dataset.cargo; S.body = ''; S.mode = S.cargo === 'big' ? 'dim' : S.mode === 'dim' ? 'pal' : S.mode; fill(); }
    if (a.id === 'cfgGo') { const t = $('.cfg-tabs [aria-selected=true]').dataset.type; S.body = t; if (S.mode === 'dim') S.mode = 'pal'; if (S.cargo === 'big' && BODY[t].cap === 18) S.cargo = ''; if (S.cargo === 'big') S.mode = 'dim'; if (t === 'ref') { S.mode = S.mode === 'dim' ? 'pal' : S.mode; S.cargo = 'cold'; S.temp = +$('#temp').value; S.body = ''; } else if (S.cargo === 'cold') S.cargo = ''; if (S.mode === 'pal' && BODY[t].cap === 18) S.pal = Math.min(S.pal, 18); fill(); }
    if (a.id === 'roGo') { const c = $('#cities .is-on'); if (c) { setCity('from', 'Москва'); setCity('to', c.textContent); } }
    // груз уже выбран кнопкой, а маршрута нет — начинаем с маршрута; иначе сразу к первому неотвеченному
    setTimeout(() => enter(), $('#nav').classList.contains('is-open') ? 60 : 0);
  });

  function fill() {
    inputs.forEach(i => { i.value = S[i.dataset.city]; });
    if (S.cargo) radio('cargo', S.cargo); else $$('input[name=cargo]', form).forEach(r => { r.checked = false; });
    radio('mode', S.mode); if (S.when) radio('when', S.when);
    $('#wDetail').value = S.detail; $('#wDate').value = S.date; $('#wIns').checked = S.ins;
    [['#dL', 'L'], ['#dW', 'W'], ['#dH', 'H'], ['#dT', 'T']].forEach(([id, k]) => { $(id).value = S.dim[k] || ''; });
    upd();
  }
  fill(); goStep(S.step, true); map.go(true);
})();
