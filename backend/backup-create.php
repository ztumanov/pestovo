<?php
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit;
require __DIR__.'/backup.php';
if(!flock(siteLock(),LOCK_EX|LOCK_NB))throw new RuntimeException('Site busy');
$id=createBackup(database(),'@console');
echo encodeData(copyInfo(backupPath($id))).PHP_EOL;
