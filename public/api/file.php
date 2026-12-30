<?php
ini_set('display_errors','0');
require dirname(__DIR__,2).'/backend/media.php';
try {
    if (!in_array($_SERVER['REQUEST_METHOD'],['GET','HEAD'],true)) failAuth(405);
    $id=$_GET['id']??'';
    if (!is_string($id) || !preg_match('/^[a-f0-9]{32}$/D',$id)) failAuth(404);
    $db=database();
    $file=mediaRow($db,$id);
    $column=$db->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'?'BINARY payload':'payload';
    $q=$db->prepare("SELECT 1 FROM site_sections WHERE INSTR($column, ?) > 0 LIMIT 1");
    $q->execute([MEDIA_URL.$id]);
    $published=(bool)$q->fetchColumn();
    $q->closeCursor();
    if (!$published){
        startStaffSession();
        requireRight($db,mediaRight($file['kind']));
        session_write_close();
    }
    $kind=$file['kind'];
    $thumb=isset($_GET['thumb']) && $kind==='webp';
    $path=mediaDir().'/'.$file['storage_key'].($thumb?'.thumb':'');
    $handle=@fopen($path,'rb');
    if (!$handle) failAuth(404);
    $size=fstat($handle)['size'];
    $start=0; $end=$size-1;
    if ($published){
        $tag='"'.hash('sha256',$file['storage_key'].($thumb?'.thumb':'')).'"';
        header('Cache-Control: private, no-cache');
        header('ETag: '.$tag);
        if (($_SERVER['HTTP_IF_NONE_MATCH']??'')===$tag && !isset($_SERVER['HTTP_RANGE'])){
            http_response_code(304);
            exit;
        }
    } else {
        header('Cache-Control: private, no-store');
    }
    header('X-Content-Type-Options: nosniff');
    header("Content-Security-Policy: sandbox; default-src 'none'");
    header('Cross-Origin-Resource-Policy: same-origin');
    header('Accept-Ranges: bytes');
    if (isset($_SERVER['HTTP_RANGE'])){
        if (!preg_match('/^bytes=(\d*)-(\d*)$/D',$_SERVER['HTTP_RANGE'],$m) || $m[1].$m[2]===''){
            header("Content-Range: bytes */$size"); failAuth(416);
        }
        $start=$m[1]===''?max(0,$size-(int)$m[2]):(int)$m[1];
        if ($m[1]!=='' && $m[2]!=='') $end=min($end,(int)$m[2]);
        if ($start>$end){ header("Content-Range: bytes */$size"); failAuth(416); }
        http_response_code(206);
        header("Content-Range: bytes $start-$end/$size");
    }
    $mode=mediaRight($kind)==='documents'?'attachment':'inline';
    header('Content-Type: '.MEDIA_MIME[$kind]);
    header("Content-Disposition: $mode; filename*=UTF-8''".rawurlencode($file['filename']));
    $left=$end-$start+1;
    header('Content-Length: '.$left);
    if ($_SERVER['REQUEST_METHOD']==='HEAD') exit;
    fseek($handle,$start);
    while ($left>0 && !connection_aborted()){
        $chunk=fread($handle,min(65536,$left));
        if ($chunk===false || $chunk==='') break;
        echo $chunk;
        $left-=strlen($chunk);
    }
} catch (Throwable $e) {
    failAuth(503);
}
