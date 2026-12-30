<?php
require_once dirname(__DIR__,1).'/backend/runtime.php';
header("Content-Security-Policy: default-src 'self'; img-src 'self' https:; media-src 'self' https:; connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com; frame-src https://yandex.ru https://yandex.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-cache');
$template=dirname(__DIR__).'/backend/site.html';
if (!siteConfig()) $template=__DIR__.'/site/index.html';
if (!is_readable($template)) { http_response_code(503); exit; }
readfile($template);
