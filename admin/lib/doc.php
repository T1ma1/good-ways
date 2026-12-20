<?php
/* Разбор текста договора и сборка страниц раздела «Партнёрам».
   Текст хранится как обычный текст (content/oferta.txt): абзац = строка.
     «3. СТОИМОСТЬ УСЛУГ»   раздел
     «3.1. Текст…»          пункт (номер попадает в содержание и получает ссылку)
     «- текст», «a) текст»  перечисление
     «ячейка | ячейка»      строка таблицы; « // » внутри ячейки = перенос строки
   Работает на PHP 7.4 и новее, без сторонних библиотек. */

namespace GW;

if (defined('GW_DOC')) return;
define('GW_DOC', 1);

function t($s) { return htmlspecialchars((string)$s, ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function a($s) { return htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

const ICON_AR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_DL = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v10M5.500 8.800L10 13.200l4.500-4.400M3.500 17h13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const ICON_CP = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M13 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const ICON_PR = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 7V3h8v4M6 14H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-2M6 11.500h8V17H6z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>';

/** Строки текста: одинаковые переводы строк, обычные пробелы, без пустых. Возвращает [номер строки => текст]. */
function text_lines($text)
{
    $text = str_replace(["\r\n", "\r"], "\n", (string)$text);
    $text = preg_replace('/^\x{FEFF}/u', '', $text);
    $out = [];
    foreach (explode("\n", $text) as $i => $l) {
        // неразрывные пробелы (в суммах вроде «10 000 000,00») сохраняем как есть
        $l = preg_replace('/^[\s\x{00A0}]+|[\s\x{00A0}]+$/u', '', preg_replace('/[\t ]+/u', ' ', $l));
        if ($l !== '') $out[$i + 1] = $l;
    }
    return $out;
}

/** «ОСНОВНЫЕ ТЕРМИНЫ» -> «Основные термины». Смешанный регистр не трогаем. */
function sentence_case($s)
{
    if (preg_match('/\p{Ll}/u', $s)) return $s;
    $s = mb_strtolower($s, 'UTF-8');
    return mb_strtoupper(mb_substr($s, 0, 1, 'UTF-8'), 'UTF-8') . mb_substr($s, 1, null, 'UTF-8');
}

function clause_id($n) { return 'p' . str_replace('.', '-', $n); }

function cmp_num($a, $b)
{
    $x = explode('.', $a); $y = explode('.', $b);
    for ($i = 0; $i < max(count($x), count($y)); $i++) {
        $p = (int)($x[$i] ?? -1); $q = (int)($y[$i] ?? -1);
        if ($p !== $q) return $p < $q ? -1 : 1;
    }
    return 0;
}

/**
 * Разбор текста договора.
 * @return array pre: вступление; blocks: всё остальное по порядку; sections: [номер => название];
 *               ids: [номер пункта => true]; clauses: [номер => полный текст пункта]; warn: замечания.
 */
function parse_doc($text)
{
    $lines = text_lines($text);
    $pre = []; $blocks = []; $sections = []; $ids = []; $clauses = []; $warn = [];
    $secN = null; $last = null; $table = null; $cur = null;
    $w = function ($line, $msg) use (&$warn) { $warn[] = ['line' => $line, 'msg' => $msg]; };
    $flush = function () use (&$table, &$blocks, $w) {
        if ($table === null) return;
        $n = count($table['rows'][0]);
        foreach ($table['rows'] as $i => $r) {
            if (count($r) !== $n) { $w($table['line'] + $i, 'В строке таблицы ' . count($r) . ' ячеек, а в первой строке ' . $n . '. Проверьте разделители « | ».'); break; }
        }
        $table['head'] = (bool)preg_match('/^№/u', $table['rows'][0][0]);
        $blocks[] = $table; $table = null;
    };

    foreach ($lines as $no => $l) {
        if (preg_match('/ \|( |$)/', $l)) {
            $cells = array_map('trim', preg_split('/ \|(?: |$)/', $l));
            if ($table === null) $table = ['t' => 'table', 'rows' => [], 'line' => $no, 'after' => $last];
            $table['rows'][] = $cells;
            if ($cur !== null) $clauses[$cur] .= "\n" . $l;
            continue;
        }
        $flush();

        if (preg_match('/^(\d+)\.\s+(\S.*)$/u', $l, $m) && !preg_match('/\p{Ll}/u', $m[2]) && preg_match('/\p{Lu}{2}/u', $m[2])) {
            $n = $m[1];
            if (isset($sections[$n])) $w($no, "Раздел $n встречается второй раз.");
            elseif ($secN !== null && (int)$n !== (int)$secN + 1) $w($no, "После раздела $secN идёт раздел $n: проверьте нумерацию.");
            elseif ($secN === null && (int)$n !== 1) $w($no, "Первый раздел имеет номер $n, а не 1.");
            $sections[$n] = sentence_case(trim($m[2]));
            $blocks[] = ['t' => 'h2', 'n' => $n, 'title' => $sections[$n], 'line' => $no];
            $secN = $n; $last = null; $cur = null;
            continue;
        }
        if ($secN === null) { $pre[] = $l; continue; }

        if (preg_match('/^(\d+(?:\.\s?\d+)+)\.?\s*(?=\S)/u', $l, $m)) {
            $n = preg_replace('/\s/u', '', $m[1]);
            $body = substr($l, strlen($m[0]));
            if ((int)explode('.', $n)[0] !== (int)$secN) $w($no, "Пункт $n стоит в разделе $secN.");
            if (isset($ids[$n])) $w($no, "Пункт $n встречается второй раз. Ссылка в содержании ведёт только на первый.");
            elseif ($last !== null && cmp_num($n, $last) <= 0) $w($no, "Пункт $n идёт после пункта $last: проверьте нумерацию.");
            $dup = isset($ids[$n]);
            $ids[$n] = true; $last = $n; $cur = $dup ? null : $n;
            if (!$dup) $clauses[$n] = $body;
            $blocks[] = ['t' => 'c', 'n' => $n, 'text' => $body, 'line' => $no, 'dup' => $dup];
            continue;
        }
        if (preg_match('/^([-–•]|[a-zа-яё]\)|Версия №)/u', $l)) {
            $blocks[] = ['t' => 'li', 'text' => preg_replace('/^[-–•]\s*/u', '', $l), 'line' => $no];
        } elseif (!preg_match('/[\p{Ll}\d]/u', $l) && preg_match('/\p{Lu}{3}/u', $l)) {
            $blocks[] = ['t' => 'h3', 'title' => sentence_case($l), 'line' => $no]; $cur = null;
            continue;
        } else {
            $blocks[] = ['t' => 'p', 'text' => $l, 'line' => $no];
        }
        if ($cur !== null) $clauses[$cur] .= "\n" . $l;
    }
    $flush();

    if (!$sections) $w(0, 'Не найдено ни одного раздела. Заголовок раздела пишется так: «1. ОСНОВНЫЕ ТЕРМИНЫ» — номер, точка, название заглавными буквами.');
    // ссылки на пункты, которых нет
    $seen = [];
    foreach ($blocks as $b) {
        $texts = [];
        if (isset($b['text'])) $texts[] = $b['text'];
        if ($b['t'] === 'table') foreach ($b['rows'] as $r) foreach ($r as $c) $texts[] = $c;
        foreach ($texts as $s) {
            if (!preg_match_all('/пп?\.\s?(\d+(?:\.\d+)+)(?!\d)/u', $s, $mm)) continue;
            foreach ($mm[1] as $ref) {
                if (isset($ids[$ref]) || isset($seen[$ref])) continue;
                $seen[$ref] = true;
                $w($b['line'], "В тексте есть ссылка на пункт $ref, но такого пункта в договоре нет.");
            }
        }
    }
    return ['pre' => $pre, 'blocks' => $blocks, 'sections' => $sections, 'ids' => $ids, 'clauses' => $clauses, 'warn' => $warn];
}

/** Текст абзаца -> HTML: адреса, почта и ссылки на пункты становятся ссылками. */
function inline($s, $ids = [], $self = null)
{
    $re = '/\[\[([^|\]]*)\|([^\]]*)\]\]|(https?:\/\/[^\s<>«»"]+)|([\w.+-]+@[\w-]+(?:\.[\w-]+)+)|(пп?\.\s?)(\d+(?:\.\d+)+)(?!\d)/u';
    if (!preg_match_all($re, $s, $mm, PREG_SET_ORDER | PREG_OFFSET_CAPTURE)) return t($s);
    $out = ''; $pos = 0;
    foreach ($mm as $m) {
        $out .= t(substr($s, $pos, $m[0][1] - $pos));
        $pos = $m[0][1] + strlen($m[0][0]);
        if (isset($m[5]) && $m[5][0] !== '') {
            $n = $m[6][0];
            $out .= (isset($ids[$n]) && $n !== $self)
                ? '<a class="x" href="#' . clause_id($n) . '">' . t($m[5][0] . $n) . '</a>'
                : t($m[0][0]);
        } elseif (isset($m[4]) && $m[4][0] !== '') {
            $out .= '<a href="mailto:' . a($m[4][0]) . '">' . t($m[4][0]) . '</a>';
        } elseif (isset($m[3]) && $m[3][0] !== '') {
            $u = rtrim($m[3][0], '.,;:!?)'); $tail = substr($m[3][0], strlen($u));
            $out .= (preg_match('~^https?://(www\.)?good-ways\.ru/oferta/?$~', $u)
                ? '<a class="nb" href="oferta.html">' . t($u) . '</a>'
                : '<a href="' . a($u) . '">' . t($u) . '</a>') . t($tail);
        } else {
            $u = trim($m[1][0]);
            $out .= preg_match('~^(https?://|mailto:)~', $u) ? '<a href="' . a($u) . '">' . t($m[2][0]) . '</a>' : t($m[2][0]);
        }
    }
    return $out . t(substr($s, $pos));
}

function cell($s, $ids) { return implode('<br>', array_map(function ($p) use ($ids) { return inline(trim($p), $ids); }, explode(' // ', $s))); }

/** Тело договора: разделы, пункты, таблицы. */
function render_body($doc)
{
    $ids = $doc['ids']; $h = ''; $ul = false; $open = false; $sec = false; $used = [];
    $cul = function () use (&$h, &$ul) { if ($ul) { $h .= '</ul>'; $ul = false; } };
    $cc = function () use (&$h, &$open, $cul) { $cul(); if ($open) { $h .= "</div></div>\n"; $open = false; } };
    foreach ($doc['blocks'] as $b) {
        switch ($b['t']) {
            case 'table':
                $cc();
                if ($b['head']) {
                    $head = $b['rows'][0]; $rows = array_slice($b['rows'], 1);
                    $cap = $b['after'] ? 'Таблица к пункту ' . $b['after'] : 'Таблица';
                    $h .= '<div class="tw' . (count($rows) < 6 ? ' keep' : '') . '"><table><caption class="vh">' . t($cap) . '</caption><thead><tr>';
                    foreach ($head as $x) $h .= '<th scope="col">' . t($x) . '</th>';
                    $h .= '</tr></thead><tbody>';
                    foreach ($rows as $r) {
                        $h .= '<tr>';
                        foreach ($r as $i => $c) $h .= '<td data-l="' . a($head[$i] ?? '') . '">' . cell($c, $ids) . '</td>';
                        $h .= '</tr>';
                    }
                    $h .= "</tbody></table></div>\n";
                } else {
                    $h .= '<div class="tw kv"><table><tbody>';
                    foreach ($b['rows'] as $r) $h .= '<tr><th scope="row">' . t($r[0]) . '</th><td>' . cell(implode(' | ', array_slice($r, 1)), $ids) . '</td></tr>';
                    $h .= "</tbody></table></div>\n";
                }
                break;
            case 'h2':
                $cc(); if ($sec) $h .= "</section>\n"; $sec = true;
                $h .= '<section id="s' . a($b['n']) . '"><h2><span>' . t($b['n']) . '</span>' . t($b['title']) . "</h2>\n";
                break;
            case 'h3':
                $cc(); $h .= '<h3>' . t($b['title']) . "</h3>\n";
                break;
            case 'c':
                $cc(); $open = true; $n = $b['n']; $id = clause_id($n);
                if (isset($used[$id])) { $k = 2; while (isset($used["$id-$k"])) $k++; $id = "$id-$k"; }
                $used[$id] = true;
                $h .= '<div class="c d' . min(count(explode('.', $n)), 4) . '" id="' . $id . '"><a class="n" href="#' . $id . '" title="Скопировать ссылку на пункт ' . a($n) . '">' . t($n) . '</a><div><p>' . inline($b['text'], $ids, $n) . '</p>';
                break;
            case 'li':
                if (!$ul) { $h .= '<ul>'; $ul = true; }
                $h .= '<li>' . inline($b['text'], $ids) . '</li>';
                break;
            default:
                $cul(); $h .= '<p>' . inline($b['text'], $ids) . '</p>';
        }
    }
    $cc(); if ($sec) $h .= "</section>\n";
    return $h;
}

/** Общая оболочка страниц раздела. */
function page($file, $title, $desc, $body, $opt = [])
{
    $n = function ($u, $t) use ($file) { return '<a href="' . $u . '"' . ($u === $file ? ' aria-current="page"' : '') . '>' . $t . '</a>'; };
    $base = empty($opt['base']) ? '' : "\n<base href=\"" . a($opt['base']) . '">';
    $banner = empty($opt['banner']) ? '' : "\n<div class=\"draft\">" . t($opt['banner']) . '</div>';
    $css = empty($opt['css']) ? '' : "\n<link rel=\"stylesheet\" href=\"" . a($opt['css']) . '">';
    $js = empty($opt['js']) ? '' : "\n<script src=\"" . a($opt['js']) . '" defer></script>';
    return '<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">' . $base . '
<title>' . t($title) . ' — Good Ways</title>
<meta name="description" content="' . a($desc) . '">
<meta name="robots" content="noindex">
<link rel="icon" href="assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="css/fonts.css">
<link rel="stylesheet" href="css/style.css">
<link rel="stylesheet" href="css/docs.css">' . $css . '
</head>
<body class="doc">
<a class="skip" href="#main">К содержанию</a>' . $banner . '
<header class="dh"><div class="wrap dh-in">
  <a class="dh-logo" href="index.html"><img src="assets/img/logo.svg" width="210" height="34" alt="Good Ways, на главную"></a>
  <a class="dh-back" href="index.html"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 10H4M9 5l-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg><span>На главную</span></a>
  <nav aria-label="Партнёрам">' . $n('partneram.html', 'Партнёрам') . $n('oferta.html', 'Оферта') . $n('rekvizit.html', 'Реквизиты') . $n('anketa.html', 'Анкета') . '</nav>
  <a class="dh-tel" href="tel:88007750605">8 800 775-06-05</a>
</div></header>
<main id="main" class="wrap">
' . $body . '
</main>
<footer class="df"><div class="wrap">
  <p>ООО «Гудвейс», ИНН 5038144508</p>
  <p><a href="index.html">На главную</a><a href="tel:88007750605">8 800 775-06-05</a><a href="mailto:info@good-ways.ru">info@good-ways.ru</a><a href="privacy.html">Политика конфиденциальности</a></p>
</div></footer>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script src="js/docs.js" defer></script>' . $js . '
</body>
</html>
';
}

function safe_url($u)
{
    $u = trim((string)$u);
    if (preg_match('~^https?://[^\s"<>]+$~i', $u)) return $u;
    if (preg_match('~^[a-z0-9][a-z0-9/_.#?=&-]*$~i', $u) && strpos($u, '..') === false) return $u;
    return '';
}

/** Список приложений: бланки заявок и правила. */
function attachments($site)
{
    $h = '<ul class="rows">';
    foreach (($site['forms'] ?? []) as $f) {
        $u = safe_url($f['url'] ?? ''); if ($u === '' || trim($f['title'] ?? '') === '') continue;
        $ext = (bool)preg_match('~^https?://~i', $u);
        $h .= '<li><a href="' . a($u) . '"' . ($ext ? ' target="_blank" rel="noopener"' : '') . '><b>' . t($f['title']) . '</b><span>' . t($f['note'] ?? '') . '</span>' . ICON_AR . '</a></li>';
    }
    if (!empty($site['pravila']['on'])) {
        $h .= '<li><a href="pravila.html"><b>' . t($site['pravila']['title']) . '</b><span>' . t($site['pravila']['note']) . '</span>' . ICON_AR . '</a></li>';
    }
    return $h . '</ul>';
}

/** Кнопка «Скачать PDF» или, если файла этой редакции нет, печать из браузера. */
function pdf_button($pdf, $cls)
{
    $pdf = safe_url($pdf);
    if ($pdf !== '') return $cls === 'btn'
        ? '<a class="btn" href="' . a($pdf) . '" download><span>Скачать PDF</span>' . ICON_DL . '</a>'
        : '<a class="lnk" href="' . a($pdf) . '" download>Скачать PDF</a>';
    return $cls === 'btn'
        ? '<button class="btn" type="button" data-print><span>Распечатать или сохранить в PDF</span>' . ICON_PR . '</button>'
        : '<button class="lnk" type="button" data-print>Распечатать или сохранить в PDF</button>';
}

function page_oferta($doc, $site, $opt = [])
{
    $o = $site['oferta'];
    $toc = '';
    foreach ($doc['sections'] as $n => $title) $toc .= '<li><a href="#s' . a($n) . '"><span>' . t($n) . '</span>' . t($title) . '</a></li>';
    $pre = '';
    foreach ($doc['pre'] as $p) $pre .= '<p class="pre">' . inline($p, $doc['ids']) . "</p>\n";
    $body = '<div class="ph">
  <h1>' . t($o['h1']) . '</h1>
  <p class="lead">' . t($o['lead']) . '</p>
  <p class="upd">Последнее обновление: ' . t($o['updated']) . '</p>
  <div class="acts">' . pdf_button($o['pdf'] ?? '', 'btn') . '<a class="lnk" href="anketa.html">Заполнить анкету контрагента</a></div>
</div>
<div class="lay">
  <aside class="toc" id="toc">
    <form class="find" id="find" role="search"><input type="search" id="q" placeholder="Найти в тексте" aria-label="Найти в тексте договора" autocomplete="off"><output id="qn" for="q"></output><button type="button" id="qp" aria-label="Предыдущее совпадение" hidden>' . ICON_AR . '</button><button type="submit" id="qx" aria-label="Следующее совпадение" hidden>' . ICON_AR . '</button></form>
    <button class="toc-b" id="tocB" type="button" aria-expanded="false" aria-controls="tocL"><span id="tocT">Содержание</span></button>
    <nav id="tocL" aria-label="Содержание договора"><ol>' . $toc . '<li><a href="#app"><span></span>Приложения</a></li></ol></nav>
  </aside>
  <article class="txt-doc" id="txt">
' . $pre . render_body($doc) . '<section id="app"><h2 class="nn">Приложения</h2>
' . attachments($site) . '</section>
  </article>
</div>';
    return page('oferta.html', 'Договор публичной оферты для перевозчиков', 'Договор публичной оферты ООО «Гудвейс» для перевозчиков и исполнителей: содержание, поиск по тексту, приложения.', $body, $opt);
}

function page_pravila($text, $site, $opt = [])
{
    $lines = array_values(text_lines($text)); $p = $site['pravila'];
    $pre = ''; $items = '';
    foreach ($lines as $l) {
        if (preg_match('/^[-–•]\s*/u', $l, $m)) $items .= ($items === '' ? '' : "\n") . '<li>' . inline(substr($l, strlen($m[0]))) . '</li>';
        elseif ($items === '') $pre .= '<p class="pre">' . inline($l) . "</p>\n";
        else $items .= "\n<li>" . inline($l) . '</li>';
    }
    $body = '<div class="ph">
  <a class="bk" href="oferta.html">Оферта</a>
  <h1>' . t($p['h1']) . '</h1>
  <p class="lead">' . t($p['lead']) . '</p>
</div>
<article class="txt-doc solo">' . $pre . ($items === '' ? '' : '<ol class="ru">' . $items . '</ol>') . '</article>';
    return page('pravila.html', 'Правила работы в системе WB Drive', 'Приложение №2 к оферте ООО «Гудвейс»: правила для перевозчиков, работающих в системе WB Drive.', $body, $opt);
}

function page_rekvizit($site)
{
    $r = $site['rekvizit']; $secs = [];
    foreach ($r['groups'] as $g) {
        $rows = [];
        foreach ($g['rows'] as $row) {
            $rows[] = '<div class="rq"><dt>' . t($row[0]) . '</dt><dd>' . t($row[1]) . '</dd><button type="button" data-copy="' . a($row[1]) . '" aria-label="Скопировать: ' . a($row[0]) . '">' . ICON_CP . '<span>Скопировать</span></button></div>';
        }
        $secs[] = '<section><h2>' . t($g['title']) . '</h2><dl>' . implode("\n", $rows) . '</dl></section>';
    }
    $body = '<div class="ph">
  <h1>Реквизиты</h1>
  <p class="lead">' . t($r['lead']) . '<span class="scr"> Нажмите на нужную строку, чтобы скопировать.</span></p>
  <div class="acts"><button class="btn" type="button" id="all"><span>Скопировать всё</span>' . ICON_CP . '</button>' . pdf_button($r['pdf'] ?? '', 'lnk') . '</div>
</div>
<div class="rqs">' . implode("\n", $secs) . '</div>';
    return page('rekvizit.html', 'Реквизиты', 'Реквизиты ООО «Гудвейс»: ИНН, КПП, ОГРН, расчётный счёт, адреса. Можно скопировать по одному или все сразу.', $body);
}

/** Быстрые ссылки на пункты; те, которых в этой редакции нет, пропускаются и попадают в замечания. */
function quick_links($doc, $site, &$warn = null)
{
    $h = '';
    foreach (($site['quick'] ?? []) as $q) {
        $ref = trim((string)($q['ref'] ?? '')); $title = trim((string)($q['title'] ?? ''));
        if ($ref === '' || $title === '') continue;
        $isSec = (bool)preg_match('/^\d+$/', $ref);
        if ($isSec ? !isset($doc['sections'][$ref]) : !isset($doc['ids'][$ref])) {
            if (is_array($warn)) $warn[] = ['line' => 0, 'msg' => 'Быстрая ссылка «' . $title . '» вела на ' . ($isSec ? 'раздел' : 'пункт') . ' ' . $ref . ', в этой редакции его нет. На странице «Партнёрам» она скрыта.'];
            continue;
        }
        $h .= '<li><a href="oferta.html#' . ($isSec ? 's' . $ref : clause_id($ref)) . '"><b>' . t($title) . '</b><span>' . ($isSec ? 'Раздел' : 'Пункт') . ' ' . t($ref) . '</span></a></li>';
    }
    return $h;
}

function page_partneram($doc, $site)
{
    $quick = quick_links($doc, $site);
    $body = '<div class="ph">
  <h1>Партнёрам и&nbsp;перевозчикам</h1>
  <p class="lead">Всё, что нужно для работы с нами: договор, анкета, формы заявок и реквизиты.</p>
</div>
<ul class="big">
  <li><a href="oferta.html"><b>Оферта для перевозчиков</b><span>Договор для ИП и компаний из России и стран ЕАЭС. С содержанием и поиском по тексту.</span><i>Читать' . ICON_AR . '</i></a></li>
  <li><a href="anketa.html"><b>Анкета контрагента</b><span>Одна страница для ИП и для юридических лиц.</span><i>Заполнить' . ICON_AR . '</i></a></li>
  <li><a href="rekvizit.html"><b>Реквизиты</b><span>ИНН, счёт, адреса. Копируются по одному или все сразу.</span><i>Открыть' . ICON_AR . '</i></a></li>
</ul>' . ($quick === '' ? '' : '
<section class="two"><h2>Быстро найти в оферте</h2><ul class="quick">' . $quick . '</ul></section>') . '
<section class="two"><h2>Приложения к оферте</h2>' . attachments($site) . '</section>';
    return page('partneram.html', 'Партнёрам', 'Договор для перевозчиков, анкета контрагента, формы заявок и реквизиты ООО «Гудвейс».', $body);
}

/** Что изменилось между двумя редакциями: по номерам пунктов. */
function diff_docs($old, $new)
{
    $norm = function ($s) { return preg_replace('/\s+/u', ' ', trim($s)); };
    $added = []; $removed = []; $changed = [];
    foreach ($new['clauses'] as $n => $txt) {
        if (!isset($old['clauses'][$n])) $added[] = (string)$n;
        elseif ($norm($old['clauses'][$n]) !== $norm($txt)) $changed[] = (string)$n;
    }
    foreach ($old['clauses'] as $n => $txt) if (!isset($new['clauses'][$n])) $removed[] = (string)$n;
    $titles = [];
    foreach ($new['sections'] as $n => $title) if (isset($old['sections'][$n]) && $old['sections'][$n] !== $title) $titles[] = (string)$n;
    $pre = $norm(implode("\n", $old['pre'])) !== $norm(implode("\n", $new['pre']));
    return ['added' => $added, 'removed' => $removed, 'changed' => $changed, 'titles' => $titles, 'pre' => $pre,
        'same' => !$added && !$removed && !$changed && !$titles && !$pre];
}

/** Все страницы раздела из исходников. Возвращает [имя файла => HTML] и замечания. */
function build_pages($ofertaText, $pravilaText, $site)
{
    $doc = parse_doc($ofertaText);
    $site['pravila']['on'] = count(text_lines($pravilaText)) > 0;
    $warn = $doc['warn'];
    quick_links($doc, $site, $warn);
    $pages = [
        'oferta.html' => page_oferta($doc, $site),
        'partneram.html' => page_partneram($doc, $site),
        'rekvizit.html' => page_rekvizit($site),
    ];
    if ($site['pravila']['on']) $pages['pravila.html'] = page_pravila($pravilaText, $site);
    return ['pages' => $pages, 'warn' => $warn, 'doc' => $doc];
}
