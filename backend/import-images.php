<?php
if (PHP_SAPI!=='cli') exit;
require __DIR__.'/media.php';
$db=database();
$dir=mediaDir();
if (!is_dir($dir) && !mkdir($dir,0700,true)) throw new RuntimeException();
$targets=[];
$map=[];
$db->beginTransaction();
try {
    mediaLock($db);
    if (mediaTotal($db) || $db->query('SELECT COUNT(*) FROM content_history')->fetchColumn()) {
        throw new RuntimeException('Импорт фотографий доступен только на этапе начального заполнения.');
    }
    $insert=$db->prepare('INSERT INTO media_files(id,storage_key,filename,kind,bytes_total,author,updated,version) VALUES(?,?,?,?,?,?,?,1)');
    foreach (glob(dirname(__DIR__).'/pestovo-main/public/images/pestovo_*.png') as $path){
        $size=getimagesize($path);
        if (!$size || !in_array($size[2],[IMAGETYPE_JPEG,IMAGETYPE_PNG],true) || $size[0]*$size[1]>16000000) throw new RuntimeException();
        $id=bin2hex(random_bytes(16));
        $storage=bin2hex(random_bytes(16));
        $targets[]=$target=$dir.'/'.$storage;
        $bytes=storeMedia($path,'webp',$target);
        $insert->execute([$id,$storage,basename($path,'.png').'.webp','webp',$bytes,'@import',time()]);
        $map['/images/'.basename($path)]=MEDIA_URL.$id;
    }
    if (!$map || mediaTotal($db)>mediaQuota()) throw new RuntimeException();
    $update=$db->prepare('UPDATE site_sections SET payload=? WHERE section_id=? AND revision=1');
    $count=0;
    foreach ($db->query('SELECT section_id,payload FROM site_sections')->fetchAll() as $row){
        $payload=str_replace(array_keys($map),array_values($map),$row['payload'],$n);
        if (!$n) continue;
        $update->execute([$payload,$row['section_id']]);
        if (!$update->rowCount()) throw new RuntimeException();
        $count+=$n;
    }
    $db->commit();
    echo count($map)." images, $count references\n";
} catch(Throwable $e){
    if ($db->inTransaction()) $db->rollBack();
    foreach($targets as $target) removeMediaFiles($target);
    throw $e;
}
