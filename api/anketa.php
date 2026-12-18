<?php
/* Приём анкеты контрагента: проверка по схеме assets/data/anketa.json и письмо на почту компании.
   На сервере анкета не хранится: в журнал пишется только время, номер и результат.
   GET  ?start=1  -> ключ формы (защита от роботов) и признак, что отправка настроена
   POST (JSON)    -> отправка */

namespace GW;

require __DIR__ . '/../admin/lib/gw.php';
require __DIR__ . '/../admin/lib/mail.php';

header('X-Robots-Tag: noindex');
header('Referrer-Policy: same-origin');

$cfg = config();
$key = secret();
// готово к приёму: указаны оба адреса, а папка data/ доступна на запись (в ней лежит ключ подписи)
$ready = valid_email($cfg['anketa_to']) && valid_email($cfg['mail_from']) && is_file(data_dir() . '/secret.php');
$sign = function ($ts) use ($key) { return hash_hmac('sha256', 'anketa.' . $ts, $key); };

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!rate_ok('anketa-start-' . client_ip(), 120, 3600)) json_out(['ok' => false, 'code' => 'rate'], 429);
    $ts = time();
    json_out(['ok' => true, 'ready' => $ready, 't' => $ts . '.' . $sign($ts)]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['ok' => false, 'code' => 'method'], 405);

$fail = function ($code, $msg, $http, $extra = []) { json_out(['ok' => false, 'code' => $code, 'msg' => $msg] + $extra, $http); };
$CALL = 'Свяжитесь с нами по телефону 8 800 775-06-05.';

if (!$ready) $fail('config', 'Отправка анкеты с сайта пока не настроена. ' . $CALL, 503);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 300000) $fail('size', 'Анкета слишком большая.', 413);
$raw = (string)file_get_contents('php://input', false, null, 0, 300001);
if (strlen($raw) > 300000) $fail('size', 'Анкета слишком большая.', 413);
$in = json_decode($raw, true);
if (!is_array($in)) $fail('format', 'Анкета пришла в непонятном виде. Обновите страницу и попробуйте ещё раз.', 400);

// поле-ловушка: человек его не видит и не заполняет
if (trim((string)($in['company_site'] ?? '')) !== '') json_out(['ok' => true, 'id' => 'A' . date('ymd-Hi') . '-0000', 'time' => date('d.m.Y H:i')]);

// ключ формы: выдан этим сайтом, не моложе 8 секунд и не старше суток
$t = explode('.', (string)($in['t'] ?? ''), 2);
if (count($t) !== 2 || !ctype_digit($t[0]) || !hash_equals($sign($t[0]), $t[1])) $fail('token', 'Страница устарела. Обновите её: введённые данные сохранятся.', 400);
$age = time() - (int)$t[0];
if ($age > 86400) $fail('expired', 'Страница была открыта слишком долго.', 400);
if ($age < 8) $fail('fast', 'Анкета отправлена слишком быстро. Подождите несколько секунд и нажмите ещё раз.', 429);

if (!rate_ok('anketa-' . client_ip(), 6, 3600, false) || !rate_ok('anketa-all', 80, 3600, false)) $fail('rate', 'С этого адреса уже отправлено несколько анкет. Попробуйте через час. ' . $CALL, 429);

$schema = read_json(root() . '/assets/data/anketa.json', null);
$type = (string)($in['type'] ?? '');
if (!$schema || !isset($schema['types'][$type])) $fail('type', 'Выберите, кто заполняет анкету: ИП или юридическое лицо.', 422);
$T = $schema['types'][$type];
if (empty($in['consent'])) $fail('consent', 'Отметьте согласие на обработку персональных данных.', 422);

$val = function ($v, $max) { return is_string($v) || is_numeric($v) ? trim(str_limit(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', str_replace(["\r\n", "\r"], "\n", (string)$v)), $max)) : ''; };
$fields = is_array($in['fields'] ?? null) ? $in['fields'] : [];
$answers = is_array($in['answers'] ?? null) ? $in['answers'] : [];
$bad = []; $groups = []; $v = [];
foreach ($T['groups'] as $g) {
    $rows = [];
    foreach ($g['fields'] as $f) {
        $x = $val($fields[$f['name']] ?? '', ($f['kind'] ?? '') === 'long' ? 3000 : 600);
        if ($x === '' && empty($f['opt'])) $bad[] = $f['name'];
        $v[$f['name']] = $x;
        if ($x !== '') $rows[] = [$f['label'], $x];
    }
    $groups[] = [$g['title'], $rows];
}
$qa = [];
foreach ($T['questions'] as $q) {
    $ans = is_array($answers[$q['id']] ?? null) ? $answers[$q['id']] : [];
    $yn = (string)($ans['v'] ?? ''); $det = $val($ans['d'] ?? '', 3000);
    if ($yn !== 'yes' && $yn !== 'no') { $bad[] = $q['id']; continue; }
    if ($yn === 'yes' && $det === '') { $bad[] = $q['id']; continue; }
    $qa[] = [$q['text'], $yn === 'yes' ? 'Да' : 'Нет', $yn === 'yes' ? $det : ''];
}
if ($bad) $fail('fields', 'Заполнены не все поля.', 422, ['fields' => $bad]);

rate_ok('anketa-' . client_ip(), 6, 3600); rate_ok('anketa-all', 80, 3600);

$id = 'A' . date('ymd-Hi') . '-' . strtoupper(bin2hex(random_bytes(2)));
$when = date('d.m.Y H:i');
$name = $type === 'ip' ? ($v['fio_full'] ?? '') : ($v['shortname'] ?? ($v['fullname'] ?? ''));
$subject = 'Анкета контрагента, ' . $T['short'] . ': ' . str_limit(preg_replace('/\s+/u', ' ', $name), 90) . ', ИНН ' . str_limit(preg_replace('/\s+/u', ' ', $v['inn'] ?? ''), 20) . ' (' . $id . ')';

$text = $T['title'] . "\nНомер: $id\nОтправлена с сайта: $when (мск)\n";
$html = '<div style="font:15px/1.5 Arial,Helvetica,sans-serif;color:#0D1524;max-width:760px">'
    . '<h1 style="font-size:22px;margin:0 0 6px">' . t($T['title']) . '</h1>'
    . '<p style="margin:0 0 18px;color:#56627C">Номер ' . t($id) . ' · отправлена с сайта ' . t($when) . ' (мск)</p>';
$row = function ($k, $x) { return '<tr><td style="padding:7px 12px 7px 0;border-top:1px solid #E3DED5;vertical-align:top;width:38%;color:#56627C">' . t($k) . '</td><td style="padding:7px 0;border-top:1px solid #E3DED5;vertical-align:top">' . nl2br(t($x)) . '</td></tr>'; };
foreach ($groups as $g) {
    if (!$g[1]) continue;
    $text .= "\n" . mb_strtoupper($g[0], 'UTF-8') . "\n";
    $html .= '<h2 style="font-size:16px;margin:22px 0 6px;color:#003399">' . t($g[0]) . '</h2><table style="border-collapse:collapse;width:100%;font-size:15px">';
    foreach ($g[1] as $r) { $text .= $r[0] . ': ' . $r[1] . "\n"; $html .= $row($r[0], $r[1]); }
    $html .= '</table>';
}
$text .= "\nВОПРОСЫ\n";
$html .= '<h2 style="font-size:16px;margin:22px 0 6px;color:#003399">Вопросы</h2><table style="border-collapse:collapse;width:100%;font-size:15px">';
foreach ($qa as $i => $q) {
    $a = $q[1] . ($q[2] !== '' ? '. ' . $q[2] : '');
    $text .= ($i + 1) . '. ' . $q[0] . "\n   Ответ: " . $a . "\n";
    $html .= $row(($i + 1) . '. ' . $q[0], $a);
}
$foot = 'Согласие на обработку персональных данных отмечено на сайте ' . $when . ' (мск).';
$text .= "\n" . $foot . "\n";
$html .= '</table><p style="margin:22px 0 0;color:#56627C;font-size:13px">' . t($foot) . '</p></div>';

$reply = '';
foreach (['contact_email', 'responsible_email', 'ip_email', 'ceo_email'] as $k) if (valid_email($v[$k] ?? '')) { $reply = $v[$k]; break; }

list($ok, $how) = send_mail(['to' => $cfg['anketa_to'], 'subject' => $subject, 'text' => $text, 'html' => $html, 'reply_to' => $reply, 'id' => $id]);
$log = data_dir() . '/log/anketa.log';
if (!is_dir(dirname($log))) @mkdir(dirname($log), 0755, true);
@file_put_contents($log, now() . "\t$id\t$type\t" . ($ok ? 'ok' : 'FAIL') . "\t$how\n", FILE_APPEND | LOCK_EX);
if (!$ok) $fail('mail', 'Произошла ошибка отправки вашей анкеты. Не перезагружайте страницу, свяжитесь с нами по телефону.', 502);
json_out(['ok' => true, 'id' => $id, 'time' => $when]);
