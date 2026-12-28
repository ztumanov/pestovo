<?php
if (PHP_SAPI!=='cli') exit;
require __DIR__.'/media.php';
mediaInstall(database());
echo "OK\n";
