<?php
/* Отправка писем с сайта. Письмо: обычный текст и HTML в одном сообщении, всё в UTF-8.
   Режим file не отправляет ничего, а кладёт готовое письмо в data/outbox: так проверяют сайт до запуска. */

namespace GW;

if (defined('GW_MAIL')) return;
define('GW_MAIL', 1);

/** Заголовок с кириллицей по RFC 2047, длинные строки режутся на части по границам символов. */
function mime_header($s)
{
    $s = trim(preg_replace('/[\r\n\t]+/', ' ', (string)$s));
    if (!preg_match('/[^\x20-\x7E]/', $s)) return $s;
    $parts = []; $chunk = '';
    foreach (preg_split('//u', $s, -1, PREG_SPLIT_NO_EMPTY) as $ch) {
        if (strlen($chunk . $ch) > 42) { $parts[] = $chunk; $chunk = ''; }
        $chunk .= $ch;
    }
    if ($chunk !== '') $parts[] = $chunk;
    return implode("\r\n ", array_map(function ($p) { return '=?UTF-8?B?' . base64_encode($p) . '?='; }, $parts));
}

function valid_email($e) { return is_string($e) && strlen($e) <= 190 && !preg_match('/[\r\n,;<>\s]/', $e) && filter_var($e, FILTER_VALIDATE_EMAIL) !== false; }

/**
 * @param array $m to, subject, text, html, reply_to (необязательно), id (имя файла в режиме file)
 * @return array [bool успех, string причина]
 */
function send_mail($m)
{
    $cfg = config();
    $to = (string)$m['to']; $from = (string)$cfg['mail_from'];
    if (!valid_email($to) || !valid_email($from)) return [false, 'config'];
    $b = 'gw' . bin2hex(random_bytes(12));
    $h = [
        'From: ' . mime_header($cfg['mail_from_name']) . ' <' . $from . '>',
        'MIME-Version: 1.0',
        'Content-Type: multipart/alternative; boundary="' . $b . '"',
        'X-Mailer: good-ways-site',
    ];
    if (!empty($m['reply_to']) && valid_email($m['reply_to'])) $h[] = 'Reply-To: ' . $m['reply_to'];
    $part = function ($type, $body) use ($b) {
        return '--' . $b . "\r\nContent-Type: " . $type . "; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($body), 76, "\r\n");
    };
    $body = $part('text/plain', $m['text']) . $part('text/html', $m['html']) . '--' . $b . "--\r\n";
    $subject = mime_header($m['subject']);

    if ($cfg['mail_mode'] === 'file') {
        $f = data_dir() . '/outbox/' . preg_replace('/[^\w-]/', '', (string)($m['id'] ?? date('Ymd-His'))) . '.eml';
        $eml = 'To: ' . $to . "\r\nSubject: " . $subject . "\r\nDate: " . date('r') . "\r\n" . implode("\r\n", $h) . "\r\n\r\n" . $body;
        return [write_atomic($f, $eml), 'file'];
    }
    $ok = @mail($to, $subject, $body, implode("\r\n", $h), '-f' . $from);
    return [(bool)$ok, 'mail'];
}
