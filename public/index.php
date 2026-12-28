<?php
header("Content-Security-Policy: default-src 'self'; img-src 'self' https:; media-src 'self' https:; connect-src 'self' https://api.open-meteo.com https://marine-api.open-meteo.com; frame-src https://yandex.ru https://yandex.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
header('Referrer-Policy: no-referrer');
header('Cache-Control: no-cache');
readfile(__DIR__.'/site/index.html');


