<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
require __DIR__.'/backup.php';
if (!siteOption('SITE_DSN') || !siteOption('SITE_MEDIA_DIR') || !siteOption('SITE_BACKUP_DIR')) {
    throw new RuntimeException('Set SITE_DSN, SITE_MEDIA_DIR and SITE_BACKUP_DIR explicitly');
}
$id=$argv[1]??'';
if (!flock(siteLock(),LOCK_EX|LOCK_NB)) throw new RuntimeException('Site busy');
if (!is_file(backupDir().'/.signing-key')) throw new RuntimeException('Missing backup key');
$meta=checkArchive(backupPath($id));
ensureCopy($meta['id']===$id);
$db=database();
$tables=match ($db->getAttribute(PDO::ATTR_DRIVER_NAME)) {
    'mysql'=>'SHOW TABLES',
    'sqlite'=>"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' LIMIT 1",
};
if ($db->query($tables)->fetchColumn()!==false) {
    throw new RuntimeException('First restore requires an empty database');
}
installAuth($db);
installContent($db);
mediaInstall($db);
restoreBackup($db,'@console',$id,true);
echo "OK\n";
