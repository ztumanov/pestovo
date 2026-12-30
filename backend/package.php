<?php
declare(strict_types=1);
if (PHP_SAPI!=='cli') exit;
$root=dirname(__DIR__);
chdir($root);
if (!is_dir('dist') && !mkdir('dist',0700)) throw new RuntimeException('dist');
$path='dist/host-0-'.date('Ymd-His').'.zip';
$zip=new ZipArchive();
if ($zip->open($path,ZipArchive::CREATE|ZipArchive::EXCL)!==true) throw new RuntimeException('Archive unavailable');
$files=['hosting.example.php','public/index.php','public/fts-emblem.svg','public/golos-license.txt','public/source-serif-license.txt'];
foreach ([
    'backend'=>'access.php auth.php backup-create.php backup.php content.php core.php fields.json first-restore.php media.php pages.json pages.php preflight.php runtime.php staff.php',
    'public/admin'=>'backups.js content.js desk.css desk.js index.php login.js media.js pages.js staff.js',
    'public/api'=>'auth.php backups.php content.php dashboard.php file.php media.php reject-review.php reviews.php site.php staff.php'
] as $folder=>$names) foreach (explode(' ',$names) as $name) $files[]="$folder/$name";
$template=file_get_contents('public/site/index.html');
foreach (glob('public/site/assets/*') as $asset) {
    if (!preg_match('~^public/site/assets/[A-Za-z0-9_-]+\.(css|js|woff2)$~D',$asset)) throw new RuntimeException('Unexpected build file');
    $files[]=$asset;
}
foreach ($files as $file) {
    if (!is_file($file) || is_link($file) || !is_readable($file) || !str_starts_with(realpath($file),$root.DIRECTORY_SEPARATOR)) {
        throw new RuntimeException("Invalid package file $file");
    }
}
if (!preg_match_all('~(?:src|href)="(/site/assets/[^"]+)"~',$template,$links)) throw new RuntimeException('Missing build');
foreach ($links[1] as $asset) if (!in_array('public'.$asset,$files,true)) throw new RuntimeException('Missing asset');
foreach ($files as $file) if (!$zip->addFile($file,$file)) throw new RuntimeException($file);
if (!$zip->addFromString('backend/site.html',$template) ||
    !$zip->addFromString('HOST-0.release',"Requires hosting.local.php\n") ||
    !$zip->addFromString('public/.htaccess',"Options -Indexes\nDirectoryIndex index.php\n") ||
    !$zip->close()) throw new RuntimeException('Incomplete archive');
if ($zip->open($path,ZipArchive::CHECKCONS)!==true || $zip->numFiles!==count($files)+3) throw new RuntimeException('Check failed');
echo $path.' ('.$zip->numFiles." files)\n";
