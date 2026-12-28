<?php
require __DIR__.'/core.php';
importSite(database(), file_get_contents(dirname(__DIR__).'/pestovo-main/public/site-data.json'));
echo "Импорт завершён. Разделов: ".count(SECTIONS).PHP_EOL;
