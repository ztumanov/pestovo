<?php
declare(strict_types=1);
require_once __DIR__.'/media.php';

require_once __DIR__.'/pages.php';
const CONTENT_RIGHTS = ['pages'=>'pages',
    'resortInfo'=>'settings','hero'=>'settings','rooms'=>'rooms','medicalPrograms'=>'medical',
    'testimonials'=>'reviews','faqs'=>'settings','news'=>'news','images'=>'media',
    'extraImages'=>'media','videos'=>'media','services'=>'services','gallery'=>'media',
    'galleryCategories'=>'media','documents'=>'documents'
];

function installContent(PDO $db): void {
    installPages($db);
    $suffix=$db->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql' ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';
    $db->exec('CREATE TABLE IF NOT EXISTS review_queue (id CHAR(32) PRIMARY KEY, submitted INTEGER NOT NULL, payload TEXT NOT NULL)'.$suffix);
    $db->exec('CREATE TABLE IF NOT EXISTS content_history (
        section_id VARCHAR(64) NOT NULL, revision INTEGER NOT NULL,
        operation VARCHAR(16) NOT NULL, author VARCHAR(48) NOT NULL,
        occurred INTEGER NOT NULL, source_rev INTEGER, snapshot LONGTEXT NOT NULL,
        PRIMARY KEY(section_id,revision))'.$suffix);
}

function contentSchema(string $key): mixed {
    $schema=json_decode(file_get_contents(__DIR__.'/fields.json'),false,32,JSON_THROW_ON_ERROR);
    return $schema->$key;
}

function checkFields(mixed $value,mixed $shape,string $key,string $field=''): void {
    if (is_object($shape)) {
        if (!is_object($value) || array_diff_key((array)$value,(array)$shape)) failAuth(422);
        foreach ($shape as $name=>$child) {
            if ($key==='rooms' && $name==='photos' && !property_exists($value,$name)) continue;
            if ($key==='documents' && in_array($name,['uploadDate','fileSize'],true) && !property_exists($value,$name)) continue;
            if (!property_exists($value,$name)) failAuth(422);
            checkFields($value->$name,$child,$key,$name);
        }
    } elseif (is_array($shape)) {
        if (!is_array($value)) failAuth(422);
        $seen=[];
        foreach ($value as $item) {
            checkFields($item,$shape[0],$key);
            if (isset($item->id)) {
                if (isset($seen[$item->id])) failAuth(422);
                $seen[$item->id]=true;
            }
        }
    } elseif (is_bool($shape)) {
        if (!is_bool($value)) failAuth(422);
    } elseif (is_int($shape)) {
        if ((!is_int($value) && !is_float($value)) || !is_finite($value) || $value<0) failAuth(422);
        if ($field==='rating' && (!is_int($value) || $value<1 || $value>5)) failAuth(422);
    } else {
        if ($field==='pdfUrl' && $value===null) return;
        if (!is_string($value) || str_contains($value,chr(0))) failAuth(422);
        if (in_array($field,['id','title','name','question','author'],true) && trim($value)==='') failAuth(422);
        if (in_array($field,['url','src','image','pdfUrl','avatar','coastalNatureDirect'],true)
            || in_array($key,['images','extraImages'],true)) {
            if ($value!=='' && !preg_match('~^(?:/(?!/)|https://[^/\s]+)~i',$value)) failAuth(422);
            if (preg_match('/[\x00-\x1f\\\\]/',$value)) failAuth(422);
        }
    }
}

function contentState(PDO $db,string $key): array {
    $query=$db->prepare('SELECT s.revision,s.payload,h.snapshot,h.operation FROM site_sections s
        LEFT JOIN content_history h ON h.section_id=s.section_id AND h.revision=s.revision
        WHERE s.section_id=?');
    $query->execute([$key]);
    $row=$query->fetch();
    if (!$row) failAuth(404);
    $history=$db->prepare('SELECT revision,operation,author,occurred,source_rev FROM content_history
        WHERE section_id=? AND revision<=? ORDER BY revision DESC');
    $history->execute([$key,$row['revision']]);
    $pending=$key==='testimonials'?array_map(fn($raw)=>json_decode($raw),$db->query('SELECT payload FROM review_queue ORDER BY submitted LIMIT 50')->fetchAll(PDO::FETCH_COLUMN)):[];
    return ['pending'=>$pending,'revision'=>(int)$row['revision'],'draft'=>in_array($row['operation'],['draft','restore'],true),
        'data'=>json_decode($row['snapshot'] ?? $row['payload'],false,32,JSON_THROW_ON_ERROR),
        'history'=>$history->fetchAll(PDO::FETCH_ASSOC),'schema'=>contentSchema($key)];
}

function saveContent(PDO $db,string $key,string $right): array {
    if (!hash_equals($_SESSION['csrf'],$_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) failAuth(403);
    if (strtolower(trim(explode(';',$_SERVER['CONTENT_TYPE'] ?? '')[0]))!=='application/json') failAuth(415);
    $raw=file_get_contents('php://input',false,null,0,1048577);
    if (strlen($raw)>1048576) failAuth(413);
    $body=json_decode($raw,false,32);
    $action=$body->action ?? null;
    $version=$body->revision ?? null;
    if (!is_int($version) || !in_array($action,['draft','publish','restore','discard'],true)) failAuth(400);
    $source=null;
    if ($action==='restore') {
        $source=$body->source ?? null;
        if (!is_int($source)) failAuth(400);
        $q=$db->prepare('SELECT snapshot FROM content_history WHERE section_id=? AND revision=?');
        $q->execute([$key,$source]);
        $snapshot=$q->fetchColumn();
        if ($snapshot===false) failAuth(404);
    } elseif ($action!=='discard') {
        checkFields($body->data ?? null,contentSchema($key),$key);
        if ($key==='pages') checkPages($body->data);
        $snapshot=encodeData($body->data);
    }
    $db->beginTransaction();
    // Acquire the section lock before reading its previous published content.
    $q=$db->prepare('UPDATE site_sections SET revision=revision+1 WHERE section_id=? AND revision=?');
    $q->execute([$key,$version]);
    if (!$q->rowCount()) { $db->rollBack(); failAuth(409); }
    $actor=requireRight($db,$right);
    $q=$db->prepare('SELECT payload FROM site_sections WHERE section_id=?');
    $q->execute([$key]);
    $public=$q->fetchColumn();
    $log=$db->prepare('INSERT INTO content_history(section_id,revision,operation,author,occurred,source_rev,snapshot)
        VALUES (?,?,?,?,?,?,?)');
    if ($version===1) $log->execute([$key,1,'original','@import',0,null,$public]);
    if ($action==='discard') $snapshot=$public;
    if ($action==='publish') {
        $db->prepare('UPDATE site_sections SET payload=? WHERE section_id=?')->execute([$snapshot,$key]);
    }
    if ($key==='testimonials' && isset($body->accept)) {
        if ($action!=='draft' || !is_string($body->accept) || !in_array($body->accept,array_column($body->data,'id'),true)) failAuth(400);
        $remove=$db->prepare('DELETE FROM review_queue WHERE id=?');
        $remove->execute([$body->accept]);
        if (!$remove->rowCount()) { $db->rollBack(); failAuth(409); }
    }
    validateMediaRefs($db,$snapshot,$key);
    $log->execute([$key,$version+1,$action,$actor,time(),$source,$snapshot]);
    $state=contentState($db,$key);
    $db->commit();
    return $state;
}




