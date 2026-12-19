<?php
/* Общие функции серверной части: настройки, файлы, вход, редакции документов.
   PHP 7.4+, без сторонних библиотек и без базы данных. Всё состояние лежит в папке data/. */

namespace GW;

if (defined('GW_CORE')) return;
define('GW_CORE', 1);
require_once __DIR__ . '/doc.php';

// время публикаций и писем — московское, какой бы пояс ни стоял на хостинге
date_default_timezone_set('Europe/Moscow');

function root() { return dirname(__DIR__, 2); }
function data_dir() { return root() . '/data'; }
function seed_dir() { return root() . '/content'; }

function config()
{
    static $c = null;
    if ($c !== null) return $c;
    $c = [
        'setup_key' => '',
        'anketa_to' => '',
        'zayavka_to' => '',
        'mail_from' => '',
        'mail_from_name' => 'Сайт Good Ways',
        'mail_mode' => 'mail',
        'site_url' => '',
        'configured' => false,
    ];
    $f = data_dir() . '/config.php';
    if (is_file($f)) {
        $x = include $f;
        if (is_array($x)) $c = array_merge($c, $x, ['configured' => true]);
    }
    return $c;
}

function now() { return date('Y-m-d H:i:s'); }
function is_https() { return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https'); }
function client_ip() { return (string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'); }

function read_json($f, $def = null)
{
    if (!is_file($f)) return $def;
    $x = json_decode((string)file_get_contents($f), true);
    return is_array($x) ? $x : $def;
}

/** Запись через временный файл: при сбое на диске не остаётся половины файла. */
function write_atomic($f, $s)
{
    $d = dirname($f);
    if (!is_dir($d) && !@mkdir($d, 0755, true) && !is_dir($d)) return false;
    $tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (@file_put_contents($tmp, $s, LOCK_EX) === false) return false;
    if (!@rename($tmp, $f)) { @unlink($tmp); return false; }
    @chmod($f, 0644);
    return true;
}
function write_json($f, $x) { return write_atomic($f, json_encode($x, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n"); }

/** Секрет установки: подписи и ключи. Создаётся сам при первом обращении. */
function secret()
{
    $f = data_dir() . '/secret.php';
    if (is_file($f)) { $s = include $f; if (is_string($s) && strlen($s) >= 32) return $s; }
    $s = bin2hex(random_bytes(32));
    write_atomic($f, "<?php return '" . $s . "';\n");
    return $s;
}

/** Ограничение частоты: не больше $max событий за $window секунд на ключ. */
function rate_ok($key, $max, $window, $hit = true)
{
    $f = data_dir() . '/rate/' . sha1($key) . '.json';
    if (!is_dir(dirname($f))) @mkdir(dirname($f), 0755, true);
    $h = @fopen($f, 'c+');
    if (!$h) return true;
    flock($h, LOCK_EX);
    $raw = stream_get_contents($h);
    $t = time();
    $list = array_values(array_filter((array)json_decode($raw ?: '[]', true), function ($x) use ($t, $window) { return is_int($x) && $x > $t - $window; }));
    $ok = count($list) < $max;
    if ($ok && $hit) $list[] = $t;
    ftruncate($h, 0); rewind($h); fwrite($h, json_encode($list)); fflush($h);
    flock($h, LOCK_UN); fclose($h);
    return $ok;
}
function rate_reset($key) { @unlink(data_dir() . '/rate/' . sha1($key) . '.json'); }

function json_out($x, $code = 200)
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    echo json_encode($x, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function str_limit($s, $n) { $s = (string)$s; return mb_strlen($s, 'UTF-8') > $n ? mb_substr($s, 0, $n, 'UTF-8') : $s; }
function clean_line($s, $n = 300) { return str_limit(trim(preg_replace('/[\x00-\x1F\x7F]+/u', ' ', (string)$s)), $n); }

/* ---------- содержимое: исходники документов ---------- */

/** Действующие исходники: из data/content, а пока там пусто — из поставки (content/). */
function content()
{
    $d = data_dir() . '/content';
    $src = is_file($d . '/site.json') ? 'data' : 'seed';
    if ($src === 'seed') $d = seed_dir();
    return [
        'oferta' => (string)@file_get_contents($d . '/oferta.txt'),
        'pravila' => (string)@file_get_contents($d . '/pravila.txt'),
        'site' => read_json($d . '/site.json', []),
        'src' => $src,
    ];
}

/** Приводит присланные из редактора данные к безопасному виду; не доверяем ничему из браузера. */
function clean_content($in, $base)
{
    $site = $base['site'];
    $s = is_array($in['site'] ?? null) ? $in['site'] : [];
    $site['oferta']['lead'] = clean_line($s['oferta']['lead'] ?? $site['oferta']['lead'], 200);
    $site['oferta']['updated'] = clean_line($s['oferta']['updated'] ?? $site['oferta']['updated'], 20);
    $site['pravila']['h1'] = clean_line($s['pravila']['h1'] ?? $site['pravila']['h1'], 120);
    $site['pravila']['lead'] = clean_line($s['pravila']['lead'] ?? $site['pravila']['lead'], 200);
    $site['pravila']['title'] = clean_line($s['pravila']['title'] ?? $site['pravila']['title'], 200);
    $site['pravila']['note'] = clean_line($s['pravila']['note'] ?? $site['pravila']['note'], 120);
    if (is_array($s['forms'] ?? null)) {
        $site['forms'] = [];
        foreach (array_slice($s['forms'], 0, 30) as $f) {
            if (!is_array($f)) continue;
            $site['forms'][] = ['title' => clean_line($f['title'] ?? '', 300), 'note' => clean_line($f['note'] ?? '', 200), 'url' => clean_line($f['url'] ?? '', 600)];
        }
    }
    if (is_array($s['quick'] ?? null)) {
        $site['quick'] = [];
        foreach (array_slice($s['quick'], 0, 30) as $q) {
            if (!is_array($q)) continue;
            $site['quick'][] = ['ref' => preg_replace('/[^\d.]/', '', (string)($q['ref'] ?? '')), 'title' => clean_line($q['title'] ?? '', 120)];
        }
    }
    $txt = function ($v, $def) { return is_string($v) ? str_replace(["\r\n", "\r"], "\n", $v) : $def; };
    return ['oferta' => $txt($in['oferta'] ?? null, $base['oferta']), 'pravila' => $txt($in['pravila'] ?? null, $base['pravila']), 'site' => $site];
}

/** Проверка перед публикацией: ошибки не дают опубликовать, замечания только показываются. */
function check_content($c)
{
    $err = [];
    if (strlen($c['oferta']) > 2000000 || strlen($c['pravila']) > 500000) $err[] = 'Текст слишком большой.';
    if (!preg_match('/^\d{2}\.\d{2}\.\d{4}$/', $c['site']['oferta']['updated'])) $err[] = 'Дата обновления пишется как 19.06.2026.';
    if (trim($c['site']['oferta']['lead']) === '') $err[] = 'Заполните строку под заголовком (дата договора).';
    $built = build_pages($c['oferta'], $c['pravila'], $c['site']);
    $doc = $built['doc'];
    if (!$doc['sections']) $err[] = 'В тексте договора не найдено ни одного раздела.';
    $warn = $built['warn'];
    foreach ($c['site']['forms'] as $i => $f) {
        if ($f['title'] === '' && $f['url'] === '') continue;
        if ($f['title'] === '') $err[] = 'У бланка №' . ($i + 1) . ' нет названия.';
        if (safe_url($f['url']) === '') $err[] = 'У бланка «' . ($f['title'] ?: '№' . ($i + 1)) . '» неверная ссылка. Она должна начинаться с https://';
    }
    return ['err' => $err, 'warn' => $warn, 'built' => $built,
        'stats' => ['sections' => count($doc['sections']), 'clauses' => count($doc['clauses']), 'chars' => mb_strlen($c['oferta'], 'UTF-8')]];
}

function published_state() { return read_json(data_dir() . '/published.json', null); }

function history_list()
{
    $out = [];
    foreach (glob(data_dir() . '/history/*/meta.json') ?: [] as $f) {
        $m = read_json($f, null);
        if ($m) { $m['id'] = basename(dirname($f)); $out[] = $m; }
    }
    usort($out, function ($a, $b) { return strcmp($b['id'], $a['id']); });
    return $out;
}

function history_load($id)
{
    if (!preg_match('/^\d{8}-\d{6}(-\d+)?$/', (string)$id)) return null;
    $d = data_dir() . '/history/' . $id;
    if (!is_file($d . '/site.json')) return null;
    return ['oferta' => (string)file_get_contents($d . '/oferta.txt'), 'pravila' => (string)file_get_contents($d . '/pravila.txt'), 'site' => read_json($d . '/site.json', [])];
}

function snapshot($c, $meta)
{
    $id = date('Ymd-His'); $d = data_dir() . '/history/' . $id; $k = 1;
    while (is_dir($d)) { $k++; $d = data_dir() . '/history/' . $id . '-' . $k; }
    $ok = write_atomic($d . '/oferta.txt', $c['oferta']) && write_atomic($d . '/pravila.txt', $c['pravila']) && write_json($d . '/site.json', $c['site']) && write_json($d . '/meta.json', $meta);
    return $ok ? basename($d) : null;
}

/**
 * Публикация: записывает исходники в data/content, собирает страницы в корень сайта, кладёт копию в историю.
 * $pdf: null — не трогать, '' — снять файл с сайта, путь к временному файлу — поставить новый.
 */
function publish($c, $pdf = null)
{
    $chk = check_content($c);
    if ($chk['err']) return ['ok' => false, 'err' => $chk['err']];
    $root = root(); $old = content(); $oldDoc = parse_doc($old['oferta']);
    $diff = diff_docs($oldDoc, $chk['built']['doc']);

    if (!history_list()) {
        if (!snapshot($old, ['time' => now(), 'updated' => $old['site']['oferta']['updated'] ?? '', 'note' => 'Редакция, которая стояла на сайте до первых правок', 'stats' => null, 'diff' => null]))
            return ['ok' => false, 'err' => ['Не удалось записать в папку data/. Проверьте права на запись.']];
    }

    $pdfRel = 'assets/files/good-ways-oferta.pdf';
    if (is_string($pdf) && $pdf !== '') {
        if (!is_dir(dirname("$root/$pdfRel"))) @mkdir(dirname("$root/$pdfRel"), 0755, true);
        $moved = is_uploaded_file($pdf) ? @move_uploaded_file($pdf, "$root/$pdfRel") : @rename($pdf, "$root/$pdfRel");
        if (!$moved) return ['ok' => false, 'err' => ['Не удалось сохранить PDF. Проверьте права на запись в assets/files.']];
        @chmod("$root/$pdfRel", 0644);
        $c['site']['oferta']['pdf'] = $pdfRel . '?v=' . date('YmdHis');
    } elseif ($pdf === '') {
        if (is_file("$root/$pdfRel")) @rename("$root/$pdfRel", data_dir() . '/history/pdf-' . date('Ymd-His') . '.pdf');
        $c['site']['oferta']['pdf'] = '';
    } else {
        $c['site']['oferta']['pdf'] = $old['site']['oferta']['pdf'] ?? '';
    }

    $built = build_pages($c['oferta'], $c['pravila'], $c['site']);
    $hash = [];
    foreach ($built['pages'] as $name => $html) {
        if (!write_atomic("$root/$name", $html)) return ['ok' => false, 'err' => ["Не удалось записать страницу $name. Проверьте права на запись в папку сайта."]];
        $hash[$name] = sha1($html);
    }
    if (empty($built['pages']['pravila.html']) && is_file("$root/pravila.html")) @unlink("$root/pravila.html");

    $d = data_dir() . '/content';
    write_atomic($d . '/oferta.txt', $c['oferta']); write_atomic($d . '/pravila.txt', $c['pravila']); write_json($d . '/site.json', $c['site']);
    $meta = ['time' => now(), 'updated' => $c['site']['oferta']['updated'], 'note' => '', 'stats' => $chk['stats'], 'diff' => $diff];
    $id = snapshot($c, $meta);
    write_json(data_dir() . '/published.json', ['time' => $meta['time'], 'updated' => $meta['updated'], 'id' => $id, 'hash' => $hash]);
    @unlink(data_dir() . '/draft.json');
    return ['ok' => true, 'time' => $meta['time'], 'diff' => $diff, 'warn' => $built['warn'], 'pages' => array_keys($built['pages'])];
}

/** Страницы на диске совпадают с опубликованной редакцией? Расхождение бывает после заливки сайта поверх. */
function integrity()
{
    $st = published_state(); $bad = [];
    if (!$st) return $bad;
    foreach ($st['hash'] as $name => $h) {
        $f = root() . '/' . $name;
        if (!is_file($f) || sha1((string)file_get_contents($f)) !== $h) $bad[] = $name;
    }
    return $bad;
}

/** Пересборка страниц из действующих исходников без новой записи в истории. */
function rebuild()
{
    $c = content(); $built = build_pages($c['oferta'], $c['pravila'], $c['site']); $hash = [];
    foreach ($built['pages'] as $name => $html) {
        if (!write_atomic(root() . '/' . $name, $html)) return false;
        $hash[$name] = sha1($html);
    }
    $st = published_state();
    if ($st) { $st['hash'] = $hash; write_json(data_dir() . '/published.json', $st); }
    return true;
}

/* ---------- вход в редактор ---------- */

function session_begin()
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $path = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/admin/index.php')), '/') . '/';
    session_name('gwadm');
    session_set_cookie_params(['lifetime' => 0, 'path' => $path, 'secure' => is_https(), 'httponly' => true, 'samesite' => 'Strict']);
    ini_set('session.use_strict_mode', '1');
    ini_set('session.gc_maxlifetime', '28800');
    session_start();
    if (!empty($_SESSION['auth']) && time() - (int)($_SESSION['seen'] ?? 0) > 28800) { $_SESSION = []; session_regenerate_id(true); }
    $_SESSION['seen'] = time();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(24));
}
function authed() { return !empty($_SESSION['auth']); }
function csrf_ok() { $t = (string)($_SERVER['HTTP_X_GW_CSRF'] ?? ($_POST['csrf'] ?? '')); return $t !== '' && hash_equals((string)($_SESSION['csrf'] ?? ''), $t); }
function admin_hash() { $f = data_dir() . '/admin.php'; $h = is_file($f) ? include $f : ''; return is_string($h) ? $h : ''; }
function set_password($p) { return write_atomic(data_dir() . '/admin.php', '<?php return ' . var_export(password_hash($p, PASSWORD_DEFAULT), true) . ";\n"); }
function password_problem($p)
{
    if (mb_strlen($p, 'UTF-8') < 10) return 'Пароль должен быть не короче 10 знаков.';
    if (strlen($p) > 200) return 'Пароль слишком длинный.';
    if (preg_match('/^(.)\1+$/u', $p) || preg_match('/^(1234567890|qwertyuiop|password)/i', $p)) return 'Слишком простой пароль.';
    return '';
}
