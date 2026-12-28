<?php
declare(strict_types=1);
ini_set('display_errors','0');
require dirname(__DIR__,2).'/backend/auth.php';
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
try {
    if ($_SERVER['REQUEST_METHOD']!=='POST') failAuth(405);
    if (($_SERVER['HTTP_X_SITE_FORM']??'')!=='review' || ($_SERVER['CONTENT_TYPE']??'')!=='application/json') failAuth(403);
    $raw=file_get_contents('php://input',false,null,0,12289);
    if (strlen($raw)>12288) failAuth(413);
    $data=json_decode($raw,true,4);
    $name=$data['author']??null;
    $text=$data['text']??null;
    $rating=$data['rating']??null;
    if (!is_string($name)|| !is_string($text)|| !is_int($rating)||$rating<1||$rating>5||
        ($data['consent']??null)!==true || !preg_match('/^[^\p{C}]{1,60}$/uD',trim($name)) ||
        !preg_match('/^.{10,2000}$/usD',trim($text)) || str_contains($text,chr(0)) ||
        str_contains($text.$name,'/api/file.php')) failAuth(422);
    $db=database();
    reserveAttempt($db,hash('sha256','guest-review:'.$_SERVER['REMOTE_ADDR']),3);
    $id=bin2hex(random_bytes(16));
    $review=['id'=>$id,'author'=>trim($name),'rating'=>$rating,'date'=>gmdate('d.m.Y',time()+10800),
        'text'=>trim($text),'content'=>trim($text),'verified'=>false,'city'=>'','role'=>'','stayDate'=>'','avatar'=>''];
    $db->prepare('INSERT INTO review_queue (id,submitted,payload) VALUES(?,?,?)')->execute([$id,time(),encodeData($review)]);
    http_response_code(201);
    echo '{"accepted":true}';
} catch(Throwable $e){failAuth(503);}
