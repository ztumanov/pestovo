<?php
declare(strict_types=1);
require_once __DIR__.'/auth.php';

const MEDIA_URL='/api/file.php?id=';
const MEDIA_MIME=[
    'webp'=>'image/webp','pdf'=>'application/pdf',
    'docx'=>'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'mp4'=>'video/mp4','webm'=>'video/webm'
];

function mediaDir(): string {
    return siteOption('SITE_MEDIA_DIR') ?: dirname(__DIR__).'/var/media';
}
function mediaQuota(): int {
    return (int)(siteOption('SITE_MEDIA_QUOTA') ?: 10000000000);
}
function mediaRight(string $kind): string {
    return in_array($kind,['pdf','docx'],true)?'documents':'media';
}
function mediaInstall(PDO $db): void {
    $mysql=$db->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql';
    $suffix=$mysql?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4':'';
    $db->exec('CREATE TABLE IF NOT EXISTS media_files (
        id CHAR(32) PRIMARY KEY, storage_key CHAR(32) NOT NULL, filename VARCHAR(160) NOT NULL,
        kind VARCHAR(8) NOT NULL, bytes_total BIGINT NOT NULL, author VARCHAR(48) NOT NULL,
        updated INTEGER NOT NULL, version INTEGER NOT NULL)'.$suffix);
    $db->exec('CREATE TABLE IF NOT EXISTS media_guard (id INTEGER PRIMARY KEY, seq BIGINT NOT NULL)'.$suffix);
    $db->exec(($mysql?'INSERT IGNORE':'INSERT OR IGNORE').' INTO media_guard VALUES(1,0)');
}
function mediaLock(PDO $db): void {
    if (!$db->exec('UPDATE media_guard SET seq=seq+1 WHERE id=1')) throw new RuntimeException();
}
function mediaRow(PDO $db,string $id): array {
    $q=$db->prepare('SELECT * FROM media_files WHERE id=?');
    $q->execute([$id]);
    return $q->fetch(PDO::FETCH_ASSOC) ?: failAuth(404);
}
function mediaRefs(string $json): array {
    preg_match_all('~/api/file[.]php[?]id=([0-9a-f]{32})~',$json,$m);
    return array_unique($m[1]);
}
function mediaUsage(PDO $db,bool $history=true): array {
    $usage=[];
    $sql='SELECT section_id,payload FROM site_sections';
    if ($history) $sql.=' UNION ALL SELECT section_id,snapshot FROM content_history';
    foreach ($db->query($sql) as $row) {
        foreach(mediaRefs($row['payload']) as $id) $usage[$id][$row['section_id']]=true;
    }
    return $usage;
}
function validateMediaRefs(PDO $db,string $json,string $key): void {
    if (!str_contains($json,MEDIA_URL)) return;
    mediaLock($db);
    if ($key==='pages'){
        foreach(json_decode($json) as $page){
            if($page->image && mediaRow($db,substr($page->image,strlen(MEDIA_URL)))['kind']!=='webp')failAuth(422);
            if($page->file && mediaRight(mediaRow($db,substr($page->file,strlen(MEDIA_URL)))['kind'])!=='documents')failAuth(422);
        }
        return;
    }
    foreach(mediaRefs($json) as $id){
        $file=mediaRow($db,$id);
        if (($key==='documents')!==(mediaRight($file['kind'])==='documents')) failAuth(422);
    }
}
function checkDocx(string $path): bool {
    $zip=new ZipArchive();
    if ($zip->open($path,ZipArchive::RDONLY)!==true) return false;
    try {
        if ($zip->numFiles>2000) return false;
        $total=0;
        for($i=0;$i<$zip->numFiles;$i++){
            $stat=$zip->statIndex($i);
            $total+=$stat['size'];
            if ($total>100000000 || preg_match('~vbaProject|/embeddings/|[.][.]/|[.](exe|dll|js|php)$~i',$stat['name'])) return false;
        }
        $types=$zip->getFromName('[Content_Types].xml');
        $xml=$zip->getFromName('word/document.xml');
        if (!$types || !$xml || !str_contains($types,'wordprocessingml.document.main+xml')
            || stripos($xml,'<!DOCTYPE')!==false) return false;
        $doc=new DOMDocument();
        return @$doc->loadXML($xml,LIBXML_NONET) && $doc->documentElement->localName==='document';
    } finally { $zip->close(); }
}
function inspectUpload(array $file): array {
    if (($file['error']??1)!==UPLOAD_ERR_OK) failAuth(413);
    $path=$file['tmp_name'];
    $name=$file['name'];
    if (!is_uploaded_file($path) || !preg_match('~^[^/\\\\\x00-\x1f]{1,150}$~uD',$name)) failAuth(422);
    $ext=strtolower(pathinfo($name,PATHINFO_EXTENSION));
    $mime=(new finfo(FILEINFO_MIME_TYPE))->file($path);
    $limit=match($ext){'mp4','webm'=>100,'pdf','docx'=>20,default=>12};
    if (!$file['size'] || $file['size']>$limit*1048576) failAuth(413);
    $head=file_get_contents($path,false,null,0,4096);
    $ok=match($ext){
        'png','webp','jpg','jpeg'=>$mime==='image/'.($ext==='jpg'?'jpeg':$ext),
        'pdf'=>$mime===MEDIA_MIME['pdf'] && str_starts_with($head,'%PDF-')
            && str_contains(file_get_contents($path,false,null,-min(2048,$file['size'])),'%%EOF'),
        'docx'=>in_array($mime,[MEDIA_MIME['docx'],'application/zip'],true) && checkDocx($path),
        'mp4'=>$mime==='video/mp4' && substr($head,4,4)==='ftyp',
        'webm'=>$mime==='video/webm' && str_contains($head,'webm'),
        default=>false
    };
    if (!$ok) failAuth(422);
    if (str_starts_with($mime,'image/')){
        $size=@getimagesize($path);
        if (!$size || $size[0]*$size[1]>16000000 || max($size[0],$size[1])>12000) failAuth(422);
        $ext='webp';
        $name=pathinfo($name,PATHINFO_FILENAME).'.webp';
    }
    return [$path,$ext,$name];
}
function storeMedia(string $path,string $kind,string $target): int {
    if ($kind!=='webp'){
        if (!move_uploaded_file($path,$target)) throw new RuntimeException();
        return filesize($target);
    }
    $src=@imagecreatefromstring(file_get_contents($path));
    if (!$src) throw new InvalidArgumentException();
    $sum=0;
    foreach ([''=>2400,'.thumb'=>360] as $suffix=>$max){
        $scale=min(1,$max/max(imagesx($src),imagesy($src)));
        $w=max(1,(int)round(imagesx($src)*$scale));
        $h=max(1,(int)round(imagesy($src)*$scale));
        $out=imagecreatetruecolor($w,$h);
        imagealphablending($out,false);
        imagesavealpha($out,true);
        imagecopyresampled($out,$src,0,0,0,0,$w,$h,imagesx($src),imagesy($src));
        if (!imagewebp($out,$target.$suffix,84) || !filesize($target.$suffix)) throw new RuntimeException();
        $sum+=filesize($target.$suffix);
        unset($out);
    }
    return $sum;
}
function removeMediaFiles(string $path): void {
    foreach ([$path,$path.'.thumb'] as $file) if (is_file($file) && !@unlink($file)) error_log('Media cleanup failed');
}
function mediaTotal(PDO $db): int {
    return (int)$db->query('SELECT SUM(bytes_total) FROM media_files')->fetchColumn();
}
