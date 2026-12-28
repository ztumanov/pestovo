<?php
declare(strict_types=1);

function installPages(PDO $db): void {
    $mysql=$db->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql';
    $db->exec('CREATE TABLE IF NOT EXISTS site_sections (section_id VARCHAR(64) PRIMARY KEY,
        payload LONGTEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1)'.($mysql?' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4':''));
    $db->prepare(($mysql?'INSERT IGNORE':'INSERT OR IGNORE').' INTO site_sections(section_id,payload) VALUES (?,?)')
        ->execute(['pages',file_get_contents(__DIR__.'/pages.json')]);
}
function basePages(): array {
    return json_decode(file_get_contents(__DIR__.'/pages.json'),true,32,JSON_THROW_ON_ERROR);
}
function checkPages(array $pages): void {
    $base=array_column(basePages(),'id');
    $parents=[];
    if(count($pages)>300)failAuth(422);
    foreach($pages as $page){
        if(!in_array($page->id,$base,true) && !preg_match('/^page-[a-f0-9-]{36}$/D',$page->id))failAuth(422);
        if(!preg_match('/^.{1,140}$/uD',$page->title))failAuth(422);
        foreach([$page->image,$page->file] as $url){
            if($url!=='' && !preg_match('~^/api/file[.]php[?]id=[a-f0-9]{32}$~D',$url))failAuth(422);
        }
        if(str_contains($page->body.$page->title.$page->fileTitle,MEDIA_URL))failAuth(422);
        $parents[$page->id]=$page->parent;
    }
    if(array_diff($base,array_keys($parents)))failAuth(422);
    foreach($parents as $id=>$parent){
        $depth=1;
        while($parent!==''){
            if(!isset($parents[$parent]) || ++$depth>5)failAuth(422);
            $parent=$parents[$parent];
        }
    }
}
