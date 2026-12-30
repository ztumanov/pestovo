<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
ini_set('display_errors','0');
$failed=false;
function report(bool $ok,string $label): void {
    global $failed;
    if (!$ok) $failed=true;
    echo ($ok?'OK   ':'FAIL ').$label.PHP_EOL;
}
report(PHP_VERSION_ID>=80200 && PHP_INT_SIZE===8,'PHP 8.2+ 64-bit, detected '.PHP_VERSION);
foreach (['pdo_mysql','fileinfo','gd','zip','session'] as $name) report(extension_loaded($name),$name);
report(function_exists('imagewebp') && function_exists('imagecreatefromwebp'),'WebP');
$memory=ini_get('memory_limit');
report($memory==='-1' || ini_parse_quantity($memory)>=256*1048576,'Memory target 256M, detected '.$memory);
report(ini_parse_quantity(ini_get('upload_max_filesize'))>=100*1048576 &&
    (ini_get('post_max_size')==='0'||ini_parse_quantity(ini_get('post_max_size'))>=102*1048576),'Upload target 100M / POST 102M');
$root=dirname(__DIR__);
try {
    require __DIR__.'/backup.php';
    if (!siteConfig()) {
        report(is_readable($root.'/public/site/index.html'),'Local build');
        echo "LOCAL ONLY. Hosting settings and MySQL not tested.\n";
    } else {
        report(is_readable(__DIR__.'/site.html') && !file_exists($root.'/public/site/index.html'),'Private HTML template');
        foreach (['SITE_MEDIA_DIR','SITE_SESSION_DIR','SITE_BACKUP_DIR'] as $key) {
            $dir=siteOption($key);
            report(is_dir($dir) && is_writable($dir),$key);
        }
        $key=siteOption('SITE_BACKUP_DIR').'/.signing-key';
        report(is_readable($key) && filesize($key)===32,'Backup key');
        report(is_readable($root.'/hosting.local.php') && (fileperms($root.'/hosting.local.php') & 0007)===0,'Config hidden from other users');
        $db=database();
        report($db->query('SELECT @@character_set_connection')->fetchColumn()==='utf8mb4','MySQL utf8mb4');
        report((int)$db->query('SELECT @@max_allowed_packet')->fetchColumn()>=4194304,'MySQL packet >= 4 MiB');
    }
} catch (Throwable $e) {
    report(false,'Check private configuration, PHP modules and database connection');
}
exit($failed?1:0);
