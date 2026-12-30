<?php
declare(strict_types=1);
ini_set('display_errors','0');
require dirname(__DIR__,2).'/backend/backup.php';
try {
    startStaffSession();
    $db=database();
    $actor=requireRight($db,'staff');
    $method=$_SERVER['REQUEST_METHOD'];
    if($method==='GET' && isset($_GET['download'])){
        $id=$_GET['download'];
        $path=backupPath($id);
        checkArchive($path);
        header('Content-Type: application/zip');
        header('Content-Disposition: attachment; filename="yasnaya-'.$id.'.zip"');
        header('Content-Length: '.filesize($path));
        session_write_close();
        readfile($path);
        exit;
    }
    $message='';
    $restored=false;
    if($method==='POST'){
        if(!hash_equals($_SESSION['csrf'],$_SERVER['HTTP_X_CSRF_TOKEN']??''))failAuth(403);
        if(!flock(siteLock(),LOCK_EX|LOCK_NB))failAuth(423);
        requireRight($db,'staff');
        @set_time_limit(300);
        if(isset($_FILES['archive'])){
            $upload=$_FILES['archive'];
            if($upload['error']!==UPLOAD_ERR_OK)failAuth(413);
            $tmp=$upload['tmp_name'];
            $meta=checkArchive($tmp);
            $path=backupPath($meta['id']);
            if(is_file($path))failAuth(409);
            requireBackupSpace(filesize($tmp),filesize($tmp));
            ensureCopy(move_uploaded_file($tmp,$path));
            recordAccess($db,$actor,$meta['id'],'backupImport');
            $message='Архив проверен и добавлен. Данные сайта не изменены.';
        }else{
            if(!$_POST && empty($_SERVER['CONTENT_LENGTH']))failAuth(400);
            if(str_starts_with($_SERVER['CONTENT_TYPE']??'','multipart/'))failAuth(413);
            $body=staffPost();
            $id=$body['id']??'';
            switch($body['action']??''){
                case 'create':
                    createBackup($db,$actor);
                    $message='Копия создана и проверена.';
                    break;
                case 'verify':
                    checkArchive(backupPath($id));
                    $message='Подпись и содержимое архива проверены.';
                    break;
                case 'restore':
                    if(($body['confirm']??'')!=='ВОССТАНОВИТЬ')failAuth(400);
                    $safety=restoreBackup($db,$actor,$id);
                    echo encodeData(['restored'=>true,'safety'=>$safety]);
                    exit;
                case 'delete':
                    ensureCopy(unlink(backupPath($id)));
                    recordAccess($db,$actor,$id,'backupDelete');
                    $message='Копия удалена.';
                    break;
                default:failAuth(400);
            }
        }
    }elseif($method!=='GET')failAuth(405);
    $items=[];
    foreach(glob(backupDir().'/*.zip') as $path){
        $id=basename($path,'.zip');
        if(!preg_match('/^[a-f0-9]{32}$/D',$id))continue;
        try{
            $info=copyInfo($path);
            ensureCopy($info['id']===$id);
            $items[]=$info;
        }catch(Throwable $e){
            $items[]=['id'=>$id,'invalid'=>true,'created'=>filemtime($path),'size'=>filesize($path)];
        }
    }
    usort($items,fn($a,$b)=>$b['created']<=>$a['created']);
    echo encodeData(['items'=>$items,'used'=>backupUsage(),'quota'=>backupQuota(),'message'=>$message,'limit'=>ini_get('upload_max_filesize')]);
}catch(BackupCapacityException $e){failAuth(507);}
catch(InvalidArgumentException $e){failAuth(422);}
catch(Throwable $e){
    error_log('Backup: '.$e->getMessage().' at '.$e->getLine());
    failAuth(503);
}
