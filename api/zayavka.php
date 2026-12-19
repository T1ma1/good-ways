<?php
/* Приём заявки на перевозку из расчёта на главной: письмо на почту компании.
   На сервере заявка не хранится: в журнал пишется только время, номер и результат.
   GET  ?start=1  -> ключ формы (защита от роботов) и признак, что отправка настроена
   POST (JSON)    -> {t, company_site, consent, from, to, phone, text} */

namespace GW;

require __DIR__ . '/../admin/lib/gw.php';
require __DIR__ . '/../admin/lib/mail.php';

header('X-Robots-Tag: noindex');
header('Referrer-Policy: same-origin');

$cfg = config();
$key = secret();
// заявки идут на zayavka_to; если он не задан, на тот же адрес, что и анкеты
$to = valid_email($cfg['zayavka_to'] ?? '') ? $cfg['zayavka_to'] : $cfg['anketa_to'];
$ready = valid_email($to) && valid_email($cfg['mail_from']) && is_file(data_dir() . '/secret.php');
$sign = function ($ts) use ($key) { return hash_hmac('sha256', 'zayavka.' . $ts, $key); };

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!rate_ok('zayavka-start-' . client_ip(), 120, 3600)) json_out(['ok' => false, 'code' => 'rate'], 429);
    $ts = time();
    json_out(['ok' => true, 'ready' => $ready, 't' => $ts . '.' . $sign($ts)]);
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_out(['ok' => false, 'code' => 'method'], 405);

$fail = function ($code, $msg, $http) { json_out(['ok' => false, 'code' => $code, 'msg' => $msg], $http); };
$CALL = 'Позвоните нам: 8 800 775-06-05.';

if (!$ready) $fail('config', 'Отправка заявки с сайта пока не настроена. ' . $CALL, 503);
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 20000) $fail('size', 'Заявка слишком большая.', 413);
$raw = (string)file_get_contents('php://input', false, null, 0, 20001);
if (strlen($raw) > 20000) $fail('size', 'Заявка слишком большая.', 413);
$in = json_decode($raw, true);
if (!is_array($in)) $fail('format', 'Заявка пришла в непонятном виде. Обновите страницу и попробуйте ещё раз.', 400);

// поле-ловушка: человек его не видит и не заполняет
if (trim((string)($in['company_site'] ?? '')) !== '') json_out(['ok' => true, 'id' => 'Z' . date('ymd-Hi') . '-0000', 'time' => date('d.m.Y H:i')]);

// ключ формы: выдан этим сайтом, не моложе 4 секунд и не старше суток
$t = explode('.', (string)($in['t'] ?? ''), 2);
if (count($t) !== 2 || !ctype_digit($t[0]) || !hash_equals($sign($t[0]), $t[1])) $fail('token', 'Страница устарела.', 400);
$age = time() - (int)$t[0];
if ($age > 86400) $fail('expired', 'Страница была открыта слишком долго.', 400);
if ($age < 4) $fail('fast', 'Заявка отправлена слишком быстро. Подождите несколько секунд и нажмите ещё раз.', 429);

if (!rate_ok('zayavka-' . client_ip(), 10, 3600, false) || !rate_ok('zayavka-all', 150, 3600, false)) $fail('rate', 'С этого адреса уже отправлено несколько заявок. Попробуйте позже. ' . $CALL, 429);

$val = function ($v, $max) { return is_string($v) || is_numeric($v) ? trim(str_limit(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', str_replace(["\r\n", "\r"], "\n", (string)$v)), $max)) : ''; };
if (empty($in['consent'])) $fail('consent', 'Отметьте согласие на обработку персональных данных.', 422);
$phone = clean_line($val($in['phone'] ?? '', 40));
if (strlen(preg_replace('/\D/', '', $phone)) < 7) $fail('phone', 'Укажите телефон, по которому логист сможет перезвонить.', 422);
$text = $val($in['text'] ?? '', 4000);
if (mb_strlen($text, 'UTF-8') < 10) $fail('text', 'Заявка пустая. Обновите страницу и соберите рейс ещё раз.', 422);
$from = clean_line($val($in['from'] ?? '', 80)); $dest = clean_line($val($in['to'] ?? '', 80));

rate_ok('zayavka-' . client_ip(), 10, 3600); rate_ok('zayavka-all', 150, 3600);

$id = 'Z' . date('ymd-Hi') . '-' . strtoupper(bin2hex(random_bytes(2)));
$when = date('d.m.Y H:i');
$route = $from !== '' && $dest !== '' ? $from . ' → ' . $dest : 'маршрут не указан';
$subject = 'Заявка на перевозку: ' . $route . ', тел. ' . $phone . ' (' . $id . ')';
$foot = 'Согласие на обработку персональных данных отмечено на сайте ' . $when . ' (мск).';

$body = "Заявка на перевозку с сайта\nНомер: $id\nОтправлена: $when (мск)\nТелефон для связи: $phone\n\n" . $text . "\n\n" . $foot . "\n";
$html = '<div style="font:15px/1.5 Arial,Helvetica,sans-serif;color:#0D1524;max-width:680px">'
    . '<h1 style="font-size:22px;margin:0 0 6px">Заявка на перевозку: ' . t($route) . '</h1>'
    . '<p style="margin:0 0 16px;color:#56627C">Номер ' . t($id) . ' · отправлена с сайта ' . t($when) . ' (мск)</p>'
    . '<p style="margin:0 0 16px;font-size:18px">Телефон для связи: <b>' . t($phone) . '</b></p>'
    . '<p style="margin:0;padding:14px 16px;background:#F3F2EE;border-radius:10px">' . nl2br(t($text)) . '</p>'
    . '<p style="margin:18px 0 0;color:#56627C;font-size:13px">' . t($foot) . '</p></div>';

list($ok, $how) = send_mail(['to' => $to, 'subject' => $subject, 'text' => $body, 'html' => $html, 'reply_to' => '', 'id' => $id]);
$log = data_dir() . '/log/zayavka.log';
if (!is_dir(dirname($log))) @mkdir(dirname($log), 0755, true);
@file_put_contents($log, now() . "\t$id\t" . ($ok ? 'ok' : 'FAIL') . "\t$how\n", FILE_APPEND | LOCK_EX);
if (!$ok) $fail('mail', 'Заявка не отправилась. ' . $CALL, 502);
json_out(['ok' => true, 'id' => $id, 'time' => $when]);
