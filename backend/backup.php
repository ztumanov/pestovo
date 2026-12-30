<?php
declare(strict_types=1);
require_once __DIR__.'/content.php';

const BACKUP_TABLES=[
 'site_sections'=>'section_id,payload,revision',
 'content_history'=>'section_id,revision,operation,author,occurred,source_rev,snapshot',
 'review_queue'=>'id,submitted,payload',
 'media_files'=>'id,storage_key,filename,kind,bytes_total,author,updated,version'
];

function backupDir(): string {
    $dir=siteOption('SITE_BACKUP_DIR') ?: dirname(__DIR__).'/var/backups';
    if (!is_dir($dir) && !mkdir($dir,0700,true) && !is_dir($dir)) throw new RuntimeException();
    return $dir;
}
function ensureCopy(bool $ok): void {
    if (!$ok) throw new RuntimeException('Backup operation failed');
}
class BackupCapacityException extends RuntimeException {}

function backupUsage(): int {
    $total=0;
    foreach (new DirectoryIterator(backupDir()) as $file) {
        if ($file->isFile() && !$file->isLink() && $file->getExtension()==='zip') $total+=$file->getSize();
    }
    return $total;
}
function backupQuota(): int {
    return (int)(siteOption('SITE_BACKUP_QUOTA') ?: 0);
}
function requireBackupSpace(int $additional,int $working=0): void {
    $limit=backupQuota();
    if ($limit && backupUsage()+$additional>$limit) throw new BackupCapacityException('Archive quota exceeded');
    $free=@disk_free_space(backupDir());
    if ($working && $free!==false && $free<$working+100000000) throw new BackupCapacityException('Insufficient working space');
}
function backupKey(): string {
    $path=backupDir().'/.signing-key';
    if (!is_file($path)) {
        if (siteConfig() || glob(backupDir().'/*.zip')) throw new RuntimeException('Missing backup key');
        $key=random_bytes(32);
        ensureCopy(file_put_contents($path,$key,LOCK_EX)===32);
        @chmod($path,0600);
    }
    $key=file_get_contents($path);
    ensureCopy(strlen($key)===32);
    return $key;
}
function backupPath(string $id): string {
    if (!preg_match('/^[a-f0-9]{32}$/D',$id)) throw new InvalidArgumentException();
    return backupDir().'/'.$id.'.zip';
}
function readManifest(ZipArchive $zip): array {
    $raw=$zip->getFromName('manifest.json',4194305);
    $mac=$zip->getFromName('signature',65);
    if (!$raw || strlen($raw)>4194304 || !$mac || !hash_equals(hash_hmac('sha256',$raw,backupKey()),$mac)) throw new InvalidArgumentException();
    $meta=json_decode($raw,true,32,JSON_THROW_ON_ERROR);
    if ($meta['format']!==1 || $zip->numFiles!==count($meta['files'])+2) throw new InvalidArgumentException();
    return $meta;
}
function zipOpen(string $path): ZipArchive {
    $zip=new ZipArchive();
    if ($zip->open($path,ZipArchive::RDONLY)!==true) throw new InvalidArgumentException();
    return $zip;
}
function copyInfo(string $path): array {
    $zip=zipOpen($path);
    $meta=readManifest($zip);
    $zip->close();
    unset($meta['files']);
    return $meta+['size'=>filesize($path)];
}
function checkArchive(string $path): array {
    $zip=zipOpen($path);
    $meta=readManifest($zip);
    foreach($meta['files'] as $name=>$digest){
        $stream=$zip->getStream($name);
        if (!$stream)throw new InvalidArgumentException();
        $ctx=hash_init('sha256');
        hash_update_stream($ctx,$stream);
        fclose($stream);
        if(!hash_equals($digest,hash_final($ctx)))throw new InvalidArgumentException();
    }
    $zip->close();
    return $meta;
}
function mediaParts(array $row): array {
    $key=$row['storage_key'];
    ensureCopy((bool)preg_match('/^[a-f0-9]{32}$/D',$key));
    return $row['kind']==='webp'?[$key,$key.'.thumb']:[$key];
}
function createBackup(PDO $db,string $actor,string $type='manual'): string {
    $estimate=mediaTotal($db);
    requireBackupSpace($estimate,$estimate);
    $id=bin2hex(random_bytes(16));
    $path=backupPath($id);
    $tmp=$path.'.part';
    $meta=['format'=>1,'id'=>$id,'created'=>time(),'type'=>$type,'author'=>$actor,'counts'=>[],'files'=>[]];
    $zip=new ZipArchive();
    $temps=[];
    try {
        ensureCopy($zip->open($tmp,ZipArchive::CREATE|ZipArchive::EXCL)===true);
        $add=function(string $file,string $name)use($zip,&$meta){
            ensureCopy(is_file($file)&&!is_link($file)&&is_readable($file));
            $digest=hash_file('sha256',$file);
            ensureCopy($digest!==false && $zip->addFile($file,$name));
            $meta['files'][$name]=$digest;
        };
        foreach(BACKUP_TABLES as $table=>$fields){
            $temps[]=$file=$path.'.'.$table;
            $out=fopen($file,'xb');
            $n=0;
            foreach($db->query("SELECT $fields FROM $table",PDO::FETCH_ASSOC) as $row){
                $line=encodeData($row)."\n";
                ensureCopy(fwrite($out,$line)===strlen($line));
                ++$n;
                if($table==='media_files'){
                    foreach(mediaParts($row) as $part)$add(mediaDir().'/'.$part,'media/'.$part);
                }
            }
            ensureCopy(fclose($out));
            $meta['counts'][$table]=$n;
            $add($file,"data/$table.jsonl");
        }
        ensureCopy($meta['counts']['site_sections']===count(CONTENT_RIGHTS));
        $root=dirname(__DIR__);
        foreach(['backend','public','frontend'] as $folder){
            $dir=$root.'/'.$folder;
            if(!is_dir($dir))continue;
            foreach(new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir,FilesystemIterator::SKIP_DOTS)) as $file){
                if(!$file->isFile()||$file->isLink()||!in_array($file->getExtension(),['php','html','js','css','json','ts','tsx','woff2','svg','txt'],true))continue;
                $name=str_replace('\\','/',substr($file->getPathname(),strlen($root)+1));
                $add($file->getPathname(),'app/'.$name);
            }
        }
        foreach(['package.json','package-lock.json','tsconfig.json','vite.config.js','README.md','php-local.cmd','staff.ps1'] as $name){
            if(is_file($root.'/'.$name))$add($root.'/'.$name,'app/'.$name);
        }
        $raw=encodeData($meta);
        ensureCopy($zip->addFromString('manifest.json',$raw));
        ensureCopy($zip->addFromString('signature',hash_hmac('sha256',$raw,backupKey())));
        ensureCopy($zip->close());
        checkArchive($tmp);
        requireBackupSpace(filesize($tmp));
        ensureCopy(rename($tmp,$path));
        recordAccess($db,$actor,$id,'backup',['type'=>$type]);
        return $id;
    }finally{
        unset($zip);
        if(isset($out)&&is_resource($out))fclose($out);
        foreach($temps as $file)if(is_file($file))@unlink($file);
        if(is_file($tmp))@unlink($tmp);
    }
}
function restoreBackup(PDO $db,string $actor,string $id,bool $firstInstall=false): ?string {
    $path=backupPath($id);
    $meta=checkArchive($path);
    ensureCopy($meta['id']===$id);
    if ($firstInstall) {
        ensureCopy(PHP_SAPI==='cli');
        $rows=$db->query('SELECT section_id,payload,revision FROM site_sections')->fetchAll(PDO::FETCH_ASSOC);
        ensureCopy(count($rows)===1 && $rows[0]['section_id']==='pages' &&
            (int)$rows[0]['revision']===1 && $rows[0]['payload']===file_get_contents(__DIR__.'/pages.json'));
        foreach (['content_history','review_queue','media_files'] as $table) {
            ensureCopy(!$db->query("SELECT 1 FROM $table LIMIT 1")->fetchColumn());
        }
        $safety=null;
    } else {
        $safety=createBackup($db,$actor,'automatic');
    }
    $zip=zipOpen($path);
    $dir=mediaDir();
    if(!is_dir($dir))ensureCopy(mkdir($dir,0700,true));
    $free=@disk_free_space($dir);
    $incoming=0;
    foreach ($meta['files'] as $name=>$_) {
        if (str_starts_with($name,'media/')) {
            $entry=$zip->statName($name);
            ensureCopy($entry!==false);
            $incoming+=$entry['size'];
        }
    }
    if ($incoming>mediaQuota() || ($free!==false && $free<$incoming+100000000)) {
        throw new BackupCapacityException('Insufficient restore space');
    }
    $previous=$db->query('SELECT storage_key FROM media_files')->fetchAll(PDO::FETCH_COLUMN);
    $new=[];
    $bytes=0;
    $db->beginTransaction();
    try{
        foreach(BACKUP_TABLES as $table=>$fields){
            $db->exec("DELETE FROM $table");
            $cols=explode(',',$fields);
            $params=implode(',',array_fill(0,count($cols),'?'));
            $insert=$db->prepare("INSERT INTO $table ($fields) VALUES ($params)");
            $input=$zip->getStream("data/$table.jsonl");
            $n=0;
            while(($line=fgets($input))!==false){
                $row=json_decode($line,true,32,JSON_THROW_ON_ERROR);
                ensureCopy(array_keys($row)===$cols);
                if($table==='media_files'){
                    $parts=mediaParts($row);
                    $key=bin2hex(random_bytes(16));
                    $size=0;
                    foreach($parts as $i=>$part){
                        $target=$dir.'/'.$key.($i?'.thumb':'');
                        $stream=$zip->getStream('media/'.$part);
                        $out=fopen($target,'xb');
                        ensureCopy((bool)$out);
                        $new[]=$target;
                        $size+=stream_copy_to_stream($stream,$out);
                        fclose($stream);
                        ensureCopy(fclose($out));
                        ensureCopy(hash_equals($meta['files']['media/'.$part],hash_file('sha256',$target)));
                    }
                    $bytes+=$size;
                    ensureCopy($size===(int)$row['bytes_total']&&$bytes<=mediaQuota());
                    $row['storage_key']=$key;
                }
                $insert->execute(array_values($row));
                $n++;
            }
            fclose($input);
            ensureCopy($n===$meta['counts'][$table]);
        }
        $published=publishedData($db);
        ensureCopy(isset($published['pages']));
        $db->exec('UPDATE staff SET generation=generation+1');
        recordAccess($db,$actor,$id,'restore',['safety'=>$safety]);
        $db->commit();
    }catch(Throwable $e){
        if($db->inTransaction())$db->rollBack();
        if(isset($out)&&is_resource($out))fclose($out);
        foreach($new as $file)@unlink($file);
        throw $e;
    }
    foreach($previous as $key)if(preg_match('/^[a-f0-9]{32}$/D',$key))removeMediaFiles($dir.'/'.$key);
    return $safety;
}
