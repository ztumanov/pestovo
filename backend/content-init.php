<?php
if (PHP_SAPI!=='cli') exit;
require __DIR__.'/content.php';
installContent(database());
echo "OK\n";
