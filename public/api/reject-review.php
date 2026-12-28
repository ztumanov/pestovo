<?php
ini_set('display_errors','0');
require dirname(__DIR__,2).'/backend/auth.php';
try {
    startStaffSession();
    $db=database();
    requireRight($db,'reviews');
    $body=staffPost();
    if (!is_string($body['id']??null)) failAuth(400);
    $q=$db->prepare('DELETE FROM review_queue WHERE id=?');
    $q->execute([$body['id']]);
    if (!$q->rowCount()) failAuth(409);
    echo '{"ok":true}';
} catch(Throwable $e){failAuth(503);}
