<?php
/* Редактор документов Good Ways: оферта, приложения, правила.
   Вход по паролю. Первый вход — по одноразовому ключу из data/config.php. */

namespace GW;

require __DIR__ . '/lib/gw.php';

header('Cache-Control: no-store');
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: same-origin');
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'");

session_begin();
$cfg = config();
$a = (string)($_GET['a'] ?? '');
$post = $_SERVER['REQUEST_METHOD'] === 'POST';
$self = strtok($_SERVER['REQUEST_URI'] ?? './', '?');
$ipKey = 'login-' . client_ip();

function flash($m = null) { if ($m === null) { $x = $_SESSION['flash'] ?? ''; unset($_SESSION['flash']); return $x; } $_SESSION['flash'] = $m; }
function go($self) { header('Location: ' . $self, true, 303); exit; }
function body_json() { $x = json_decode((string)file_get_contents('php://input'), true); return is_array($x) ? $x : []; }
function need_auth($json = true) { if (!authed()) { if ($json) json_out(['ok' => false, 'err' => ['Сессия закончилась. Обновите страницу и войдите снова.'], 'auth' => false], 401); http_response_code(401); echo 'Сессия закончилась. Вернитесь в редактор и войдите снова.'; exit; } }
function need_csrf() { if (!csrf_ok()) json_out(['ok' => false, 'err' => ['Страница устарела. Обновите её и повторите.']], 403); }

/* ---------- первый вход, вход, выход ---------- */
if ($post && $a === 'setup') {
    if (!csrf_ok()) { flash('Страница устарела, попробуйте ещё раз.'); go($self); }
    if (admin_hash() !== '') go($self);
    if (!rate_ok($ipKey, 8, 900) || !rate_ok('login-all', 40, 900)) { flash('Слишком много попыток. Подождите 15 минут.'); go($self); }
    $key = (string)($_POST['key'] ?? ''); $p = (string)($_POST['password'] ?? '');
    if (strlen($cfg['setup_key']) < 16 || !hash_equals($cfg['setup_key'], $key)) { flash('Ключ установки не подошёл.'); go($self); }
    $bad = password_problem($p);
    if ($bad === '' && $p !== (string)($_POST['password2'] ?? '')) $bad = 'Пароли не совпадают.';
    if ($bad !== '') { flash($bad); go($self); }
    if (!set_password($p)) { flash('Не удалось записать в папку data/. Проверьте права на запись.'); go($self); }
    session_regenerate_id(true); $_SESSION['auth'] = 1; rate_reset($ipKey);
    go($self);
}
if ($post && $a === 'login') {
    if (!csrf_ok()) { flash('Страница устарела, попробуйте ещё раз.'); go($self); }
    if (!rate_ok($ipKey, 8, 900) || !rate_ok('login-all', 40, 900)) { flash('Слишком много попыток. Подождите 15 минут.'); go($self); }
    $h = admin_hash();
    if ($h !== '' && password_verify((string)($_POST['password'] ?? ''), $h)) {
        session_regenerate_id(true); $_SESSION['auth'] = 1; rate_reset($ipKey);
        if (password_needs_rehash($h, PASSWORD_DEFAULT)) set_password((string)$_POST['password']);
    } else {
        usleep(400000); flash('Неверный пароль.');
    }
    go($self);
}
if ($post && $a === 'logout') {
    if (csrf_ok()) { $_SESSION = []; session_regenerate_id(true); }
    go($self);
}

/* ---------- действия редактора ---------- */
if ($a === 'state') {
    need_auth();
    $c = content();
    json_out(['ok' => true, 'content' => ['oferta' => $c['oferta'], 'pravila' => $c['pravila'], 'site' => $c['site']],
        'draft' => read_json(data_dir() . '/draft.json', null), 'published' => published_state(), 'broken' => integrity(), 'history' => history_list()]);
}
if ($post && $a === 'check') {
    need_auth(); need_csrf();
    $base = content(); $c = clean_content(body_json(), $base); $chk = check_content($c);
    json_out(['ok' => true, 'err' => $chk['err'], 'warn' => $chk['warn'], 'stats' => $chk['stats'], 'diff' => diff_docs(parse_doc($base['oferta']), $chk['built']['doc']),
        'other' => $c['pravila'] !== $base['pravila'] || json_encode($c['site']) !== json_encode(clean_content([], $base)['site'])]);
}
if ($post && $a === 'draft') {
    need_auth(); need_csrf();
    $c = clean_content(body_json(), content());
    if (strlen($c['oferta']) > 2000000) json_out(['ok' => false, 'err' => ['Текст слишком большой.']], 413);
    json_out(['ok' => write_json(data_dir() . '/draft.json', ['time' => now()] + $c)]);
}
if ($post && $a === 'draft_reset') {
    need_auth(); need_csrf();
    @unlink(data_dir() . '/draft.json');
    json_out(['ok' => true]);
}
if ($post && $a === 'preview') {
    need_auth(false);
    if (!csrf_ok()) { http_response_code(403); echo 'Страница устарела. Вернитесь в редактор и обновите его.'; exit; }
    $in = json_decode((string)($_POST['payload'] ?? ''), true);
    $c = clean_content(is_array($in) ? $in : [], content());
    $doc = parse_doc($c['oferta']); $c['site']['pravila']['on'] = count(text_lines($c['pravila'])) > 0;
    $opt = ['base' => '../', 'banner' => 'Черновик. На сайте пока прежняя редакция.', 'css' => 'admin/admin.css'];
    header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'");
    header('Content-Type: text/html; charset=utf-8');
    echo (($_POST['which'] ?? '') === 'pravila') ? page_pravila($c['pravila'], $c['site'], $opt) : page_oferta($doc, $c['site'], $opt);
    exit;
}
if ($post && $a === 'publish') {
    need_auth(); need_csrf();
    $in = json_decode((string)($_POST['payload'] ?? ''), true);
    $c = clean_content(is_array($in) ? $in : [], content());
    $mode = (string)($_POST['pdf_mode'] ?? 'keep'); $pdf = null;
    if ($mode === 'remove') $pdf = '';
    if ($mode === 'upload') {
        $f = $_FILES['pdf'] ?? null;
        if (!$f || $f['error'] !== UPLOAD_ERR_OK) json_out(['ok' => false, 'err' => ['Файл PDF не загрузился. Возможно, он больше, чем разрешает хостинг.']], 400);
        if ($f['size'] > 20 * 1024 * 1024) json_out(['ok' => false, 'err' => ['PDF больше 20 МБ. Сохраните его в меньшем размере.']], 400);
        if (file_get_contents($f['tmp_name'], false, null, 0, 5) !== '%PDF-') json_out(['ok' => false, 'err' => ['Это не PDF-файл.']], 400);
        $pdf = $f['tmp_name'];
    }
    $r = publish($c, $pdf);
    if ($r['ok']) $r += ['published' => published_state(), 'history' => history_list(), 'content' => array_diff_key(content(), ['src' => 1])];
    json_out($r, $r['ok'] ? 200 : 400);
}
if ($post && $a === 'rebuild') {
    need_auth(); need_csrf();
    json_out(['ok' => rebuild(), 'broken' => integrity()]);
}
if ($a === 'rev') {
    need_auth();
    $r = history_load($_GET['id'] ?? '');
    if (!$r) json_out(['ok' => false, 'err' => ['Редакция не найдена.']], 404);
    if (($_GET['dl'] ?? '') === '1') {
        header('Content-Type: text/plain; charset=utf-8');
        header('Content-Disposition: attachment; filename="oferta-' . preg_replace('/[^\d-]/', '', (string)$_GET['id']) . '.txt"');
        echo $r['oferta']; exit;
    }
    json_out(['ok' => true, 'content' => $r]);
}
if ($post && $a === 'password') {
    need_auth(); need_csrf();
    $in = body_json();
    if (!rate_ok('pw-' . client_ip(), 8, 900)) json_out(['ok' => false, 'err' => ['Слишком много попыток. Подождите 15 минут.']], 429);
    if (!password_verify((string)($in['old'] ?? ''), admin_hash())) json_out(['ok' => false, 'err' => ['Текущий пароль введён неверно.']], 400);
    $bad = password_problem((string)($in['new'] ?? ''));
    if ($bad !== '') json_out(['ok' => false, 'err' => [$bad]], 400);
    json_out(['ok' => set_password((string)$in['new'])]);
}
if ($a !== '') { http_response_code(404); echo 'Нет такого действия.'; exit; }

/* ---------- страницы ---------- */
$csrf = a($_SESSION['csrf']); $flash = flash();
$head = function ($title) { ?><!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= t($title) ?> — Good Ways</title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="../assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../css/fonts.css">
<link rel="stylesheet" href="../css/style.css">
<link rel="stylesheet" href="../css/docs.css">
<link rel="stylesheet" href="admin.css">
</head>
<?php };

if (!authed()) {
    $first = admin_hash() === '';
    $head($first ? 'Первый вход' : 'Вход'); ?>
<body class="doc adm">
<main class="wrap gate">
  <a class="dh-logo" href="../index.html"><img src="../assets/img/logo.svg" width="210" height="34" alt="Good Ways, на главную"></a>
<?php if ($first && strlen($cfg['setup_key']) < 16) { ?>
  <h1>Редактор не настроен</h1>
  <p class="lead">Нужен файл <code>data/config.php</code> с ключом установки. Образец лежит рядом: <code>data/config.example.php</code>. Это делает тот, кто размещал сайт.</p>
<?php } elseif ($first) { ?>
  <h1>Первый вход</h1>
  <p class="lead">Задайте пароль для редактора документов. Ключ установки выдал тот, кто размещал сайт. Он сработает один раз.</p>
  <?php if ($flash) { ?><p class="msg" role="alert"><?= t($flash) ?></p><?php } ?>
  <form method="post" action="?a=setup" class="gate-f" autocomplete="off">
    <input type="hidden" name="csrf" value="<?= $csrf ?>">
    <label>Ключ установки<input type="password" name="key" required autocomplete="off"></label>
    <label>Новый пароль<input type="password" name="password" required minlength="10" autocomplete="new-password"><small>Не короче 10 знаков</small></label>
    <label>Пароль ещё раз<input type="password" name="password2" required minlength="10" autocomplete="new-password"></label>
    <button class="btn" type="submit"><span>Сохранить и войти</span></button>
  </form>
<?php } else { ?>
  <h1>Редактор документов</h1>
  <p class="lead">Оферта, приложения и правила для перевозчиков.</p>
  <?php if ($flash) { ?><p class="msg" role="alert"><?= t($flash) ?></p><?php } ?>
  <form method="post" action="?a=login" class="gate-f">
    <input type="hidden" name="csrf" value="<?= $csrf ?>">
    <label>Пароль<input type="password" name="password" required autofocus autocomplete="current-password"></label>
    <button class="btn" type="submit"><span>Войти</span></button>
  </form>
<?php } ?>
</main>
</body>
</html>
<?php exit; }

$head('Редактор документов'); ?>
<body class="doc adm" data-csrf="<?= $csrf ?>">
<header class="dh"><div class="wrap dh-in">
  <a class="dh-logo" href="../index.html" target="_blank" rel="noopener"><img src="../assets/img/logo.svg" width="210" height="34" alt="Good Ways, открыть сайт"></a>
  <nav aria-label="Разделы редактора" id="tabs">
    <button type="button" data-tab="oferta" aria-current="page">Оферта</button>
    <button type="button" data-tab="extra">Приложения и правила</button>
    <button type="button" data-tab="history">История</button>
    <button type="button" data-tab="access">Доступ</button>
  </nav>
  <form method="post" action="?a=logout" class="out"><input type="hidden" name="csrf" value="<?= $csrf ?>"><button type="submit">Выйти</button></form>
</div></header>

<main id="main" class="wrap">
<div class="ph">
  <h1>Редактор документов</h1>
  <p class="lead" id="now">Загрузка…</p>
</div>
<div id="notes"></div>

<section class="tab" data-pane="oferta">
  <div class="ed">
    <div class="ed-main">
      <div class="row2">
        <label class="f">Строка под заголовком<input type="text" id="lead" maxlength="200"><small>Например: от «07» апреля 2025г. (для перевозчиков/исполнителей)</small></label>
        <label class="f">Дата обновления<input type="text" id="updated" maxlength="10" inputmode="numeric" placeholder="дд.мм.гггг"><small><button type="button" class="tl" id="today">Поставить сегодняшнюю</button></small></label>
      </div>
      <label class="f" for="txt">Текст договора</label>
      <textarea id="txt" spellcheck="false" aria-describedby="txtH"></textarea>
      <p class="hint" id="txtH">Правьте прямо здесь или вставьте весь текст из Word целиком. Таблицы из Word при вставке превращаются в строки с разделителем « | ».</p>
    </div>
    <aside class="ed-side">
      <div class="card" id="check" aria-live="polite"><h2>Проверка</h2><p class="mute">Загрузка…</p></div>
      <div class="card">
        <h2>PDF для скачивания</h2>
        <p class="mute" id="pdfNow"></p>
        <label class="file"><input type="file" id="pdf" accept="application/pdf,.pdf"><span id="pdfL">Загрузить PDF новой редакции</span></label>
        <p class="mute" id="pdfH">Необязательно. Если текст изменён, а файла нет, старый PDF снимается с сайта, вместо него появится кнопка «Распечатать или сохранить в PDF».</p>
      </div>
      <details class="card help">
        <summary>Как оформлять текст</summary>
        <ul>
          <li>Каждый абзац с новой строки.</li>
          <li>Раздел: номер, точка и название заглавными буквами. <code>3. СТОИМОСТЬ УСЛУГ</code></li>
          <li>Пункт начинается с номера. <code>3.1. Текст пункта</code></li>
          <li>Перечисление: строка начинается с дефиса. <code>- текст</code></li>
          <li>Таблица: ячейки через черту с пробелами. <code>1 | Опоздание | Штраф</code></li>
          <li>Перенос строки внутри ячейки: <code> // </code></li>
          <li>Адреса сайтов, почта и ссылки вида «п. 5.1.14» становятся ссылками сами.</li>
        </ul>
      </details>
    </aside>
  </div>
</section>

<section class="tab" data-pane="extra" hidden>
  <div class="blk">
    <div class="blk-h"><h2>Бланки заявок</h2><p class="mute">Показываются в конце оферты и на странице «Партнёрам».</p></div>
    <div class="rowsed" id="forms"></div>
    <button type="button" class="tl add" data-add="forms">Добавить бланк</button>
  </div>
  <div class="blk">
    <div class="blk-h"><h2>Быстрые ссылки</h2><p class="mute">Блок «Быстро найти в оферте» на странице «Партнёрам». Укажите номер пункта (5.1.14) или раздела (3).</p></div>
    <div class="rowsed" id="quick"></div>
    <button type="button" class="tl add" data-add="quick">Добавить ссылку</button>
  </div>
  <div class="blk">
    <div class="blk-h"><h2>Правила, приложение №2</h2><p class="mute">Первый абзац идёт вступлением, строки с дефиса становятся нумерованным списком. Пустой текст убирает страницу с сайта.</p></div>
    <div class="row2">
      <label class="f">Заголовок страницы<input type="text" id="prH1" maxlength="120"></label>
      <label class="f">Строка под заголовком<input type="text" id="prLead" maxlength="200"></label>
    </div>
    <label class="f" for="prTxt">Текст правил</label>
    <textarea id="prTxt" class="short" spellcheck="false"></textarea>
    <p><button type="button" class="tl" data-preview="pravila">Посмотреть как на сайте</button></p>
  </div>
</section>

<section class="tab" data-pane="history" hidden>
  <div class="blk">
    <div class="blk-h"><h2>Опубликованные редакции</h2><p class="mute">Любую можно открыть в редакторе и опубликовать заново. Сама по себе история на сайте не видна.</p></div>
    <ol class="hist" id="hist"></ol>
  </div>
</section>

<section class="tab" data-pane="access" hidden>
  <div class="blk narrow">
    <div class="blk-h"><h2>Смена пароля</h2></div>
    <form id="pwF" autocomplete="off">
      <label class="f">Текущий пароль<input type="password" id="pwOld" required autocomplete="current-password"></label>
      <label class="f">Новый пароль<input type="password" id="pwNew" required minlength="10" autocomplete="new-password"><small>Не короче 10 знаков</small></label>
      <button class="btn" type="submit"><span>Сменить пароль</span></button>
    </form>
  </div>
</section>
</main>

<div class="bar" id="bar"><div class="wrap bar-in">
  <p id="barT" aria-live="polite"></p>
  <button type="button" class="tl" id="reset" hidden>Вернуть как на сайте</button>
  <button type="button" class="btn ghost" data-preview="oferta"><span class="lg">Посмотреть как на сайте</span><span class="sm">Просмотр</span></button>
  <button type="button" class="btn" id="pub" disabled><span>Опубликовать</span></button>
</div></div>

<dialog id="dlg" aria-labelledby="dlgT">
  <h2 id="dlgT">Опубликовать новую редакцию?</h2>
  <div id="dlgB"></div>
  <div class="dlg-a"><button type="button" class="btn ghost" id="dlgNo"><span>Отмена</span></button><button type="button" class="btn" id="dlgYes"><span>Опубликовать</span></button></div>
</dialog>

<form method="post" action="?a=preview" target="_blank" id="pvF" hidden><input type="hidden" name="csrf" value="<?= $csrf ?>"><input type="hidden" name="which"><input type="hidden" name="payload"></form>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script src="admin.js" defer></script>
</body>
</html>
