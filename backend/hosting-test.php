<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
function verify(bool $ok,string $label): void {
    if (!$ok) throw new RuntimeException($label);
    echo 'OK '.$label.PHP_EOL;
}
$zip=new ZipArchive();
$path=$argv[1]??'';
verify($zip->open($path,ZipArchive::CHECKCONS)===true,'ZIP');
$tmp=dirname(__DIR__).'/dist/test-'.bin2hex(random_bytes(8));
if (!mkdir($tmp,0700)) throw new RuntimeException('Temp directory');
$created=[];
try {
    for ($i=0;$i<$zip->numFiles;$i++) {
        $name=$zip->getNameIndex($i);
        if (!preg_match('~^[a-zA-Z0-9._/-]+$~D',$name) || str_contains($name,'..') ||
            preg_match('~(^/|^var/|\.local\.php|\.signing-key|\.sqlite|\.mjs|^public/site/index.html|site-data|\.zip$)~',$name)) {
            throw new RuntimeException('Unexpected archive entry');
        }
        if (in_array($name,['backend/runtime.php','backend/backup.php','backend/core.php','backend/auth.php','backend/content.php','backend/pages.php','backend/access.php','backend/media.php','HOST-0.release','hosting.example.php'],true)) {
            if (str_starts_with($name,'backend/') && !is_dir($tmp.'/backend')) mkdir($tmp.'/backend');
            $created[]=$tmp.'/'.$name;
            if (file_put_contents($tmp.'/'.$name,$zip->getFromIndex($i))===false) throw new RuntimeException('Write failed');
        }
    }
    verify($zip->locateName('backend/site.html')!==false && $zip->locateName('public/.htaccess')!==false,'Package layout');
    $zip->close();
    $missing=false;
    try { require $tmp.'/backend/runtime.php'; } catch (RuntimeException $e) { $missing=true; }
    verify($missing,'Missing config blocks local fallback');
    $created[]=$tmp.'/hosting.local.php';
    copy($tmp.'/hosting.example.php',$tmp.'/hosting.local.php');
    $invalid=false;
    try { siteConfig(); } catch (RuntimeException $e) { $invalid=true; }
    verify($invalid,'Blank template rejected');
    $settings=['host'=>'example.org','mysql_host'=>'localhost','database'=>'test','username'=>'test','password'=>'fixture'];
    file_put_contents($tmp.'/hosting.local.php','<?php return '.var_export($settings,true).';');
    require $tmp.'/backend/backup.php';
    $cfg=siteConfig();
    verify(siteOption('SITE_DSN')==='mysql:host=localhost;dbname=test;charset=utf8mb4','MySQL settings');
    verify(siteRequestStatus(['HTTP_HOST'=>'example.org','HTTPS'=>'on'],$cfg)===200,'Canonical HTTPS');
    verify(siteRequestStatus(['HTTP_HOST'=>'example.org','HTTP_X_FORWARDED_PROTO'=>'https'],$cfg)===403,'HTTPS required');
    verify(siteRequestStatus(['HTTP_HOST'=>'other.example','HTTPS'=>'on'],$cfg)===400,'Domain check');
    $blocked=false;
    try { requireBackupSpace(6000000001); } catch (BackupCapacityException $e) { $blocked=true; }
    verify($blocked && mediaQuota()===2000000000,'Archive and media budgets');
    $blocked=false;
    try { backupKey(); } catch (RuntimeException $e) { $blocked=true; }
    verify($blocked && !file_exists(backupDir().'/.signing-key'),'Missing key never replaced');
} finally {
    foreach ($created as $file) if (is_file($file)) unlink($file);
    foreach (['/var/backups','/var','/backend',''] as $dir) if (is_dir($tmp.$dir)) rmdir($tmp.$dir);
}
