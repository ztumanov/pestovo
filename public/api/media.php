<?php
ini_set('display_errors','0');
require dirname(__DIR__,2).'/backend/media.php';
try {
    startStaffSession();
    $db=database();
    $actor=requireStaff($db);
    $user=profile($db,$actor) ?? failAuth(401);
    if (!array_intersect(['documents','media'],$user['rights'])) failAuth(403);
    if ($_SERVER['REQUEST_METHOD']==='GET'){
        $usage=mediaUsage($db);
        $public=mediaUsage($db,false);
        $items=[];
        foreach ($db->query('SELECT id,filename,kind,bytes_total,author,updated,version FROM media_files ORDER BY updated DESC,id') as $row){
            if (!in_array(mediaRight($row['kind']),$user['rights'],true)) continue;
            $items[]=['id'=>$row['id'],'url'=>MEDIA_URL.$row['id'],'name'=>$row['filename'],'kind'=>$row['kind'],
                'size'=>(int)$row['bytes_total'],'version'=>(int)$row['version'],'author'=>$row['author'],
                'updated'=>(int)$row['updated'],'used'=>array_keys($usage[$row['id']]??[]),'published'=>isset($public[$row['id']])];
        }
        echo encodeData(['items'=>$items,'total'=>mediaTotal($db),'quota'=>mediaQuota()]);
        exit;
    }
    if ($_SERVER['REQUEST_METHOD']!=='POST') failAuth(405);
    if (!hash_equals($_SESSION['csrf'],$_SERVER['HTTP_X_CSRF_TOKEN']??'')) failAuth(403);
    if (!$_POST && !$_FILES) failAuth(413);
    $action=$_POST['action']??'';
    if (!in_array($action,['upload','replace','delete'],true)) failAuth(400);
    $id=$action==='upload'?bin2hex(random_bytes(16)):($_POST['id']??'');
    if (!is_string($id) || !preg_match('/^[a-f0-9]{32}$/D',$id)) failAuth(400);
    $dir=mediaDir();
    if ($action!=='delete'){
        [$path,$kind,$name]=inspectUpload($_FILES['file']??[]);
        requireRight($db,mediaRight($kind));
        if (!is_dir($dir) && !mkdir($dir,0700,true) && !is_dir($dir)) throw new RuntimeException();
        $storage=bin2hex(random_bytes(16));
        $target=$dir.'/'.$storage;
        $saved=false;
        register_shutdown_function(static function() use (&$saved,$target){
            if (!$saved) removeMediaFiles($target);
        });
        $bytes=storeMedia($path,$kind,$target);
    }
    $db->beginTransaction();
    mediaLock($db);
    $old=null;
    if ($action!=='upload'){
        $old=mediaRow($db,$id);
        requireRight($db,mediaRight($old['kind']));
        if ((string)$old['version']!==($_POST['version']??'')) failAuth(409);
        $used=isset(mediaUsage($db)[$id]);
        if ($action==='delete' && $used) failAuth(409);
        if ($action==='replace'){
            if ($kind!==$old['kind']) failAuth(422);
            if ($used) requireRight($db,'staff');
        }
    }
    if ($action==='delete'){
        $db->prepare('DELETE FROM media_files WHERE id=?')->execute([$id]);
    } else {
        requireRight($db,mediaRight($kind));
        if (mediaTotal($db)+$bytes-($old['bytes_total']??0)>mediaQuota()) failAuth(507);
        $sql=$old?'UPDATE media_files SET storage_key=?,filename=?,kind=?,bytes_total=?,author=?,updated=?,version=version+1 WHERE id=?'
            :'INSERT INTO media_files(storage_key,filename,kind,bytes_total,author,updated,id,version) VALUES(?,?,?,?,?,?,?,1)';
        $db->prepare($sql)->execute([$storage,$name,$kind,$bytes,$actor,time(),$id]);
    }
    $db->commit();
    $saved=true;
    if ($old) removeMediaFiles($dir.'/'.$old['storage_key']);
    echo encodeData(['id'=>$id,'url'=>MEDIA_URL.$id]);
} catch (InvalidArgumentException $e) {
    failAuth(422);
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    error_log('Media: '.get_class($e));
    failAuth(503);
}
