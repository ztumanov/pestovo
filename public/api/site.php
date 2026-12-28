<?php
require dirname(__DIR__, 2).'/backend/core.php';
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    header('Allow: GET');
    http_response_code(405);
    exit('{"error":"GET only"}');
}
try {
    echo encodeData(publishedData(database()));
} catch (Throwable $e) {
    http_response_code(503);
    echo '{"error":"Site unavailable"}';
}
