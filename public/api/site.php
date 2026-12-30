<?php
ini_set('display_errors','0');
require dirname(__DIR__, 2).'/backend/core.php';
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    exit('{"error":"GET only"}');
}
try {
    $json=encodeData(publishedData(database()));
    $tag='"'.hash('sha256',$json).'"';
    header('Cache-Control: private, no-cache');
    header('ETag: '.$tag);
    if (($_SERVER['HTTP_IF_NONE_MATCH']??'')===$tag) {
        http_response_code(304);
        exit;
    }
    echo $json;
} catch (Throwable $e) {
    http_response_code(503);
    echo '{"error":"Site unavailable"}';
}
