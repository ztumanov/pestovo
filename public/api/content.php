<?php
ini_set('display_errors','0');
require dirname(__DIR__,2).'/backend/content.php';
try {
    startStaffSession();
    $db=database();
    $login=requireStaff($db);
    $method=$_SERVER['REQUEST_METHOD'];
    $key=$_GET['section'] ?? '';
    if ($method==='GET' && $key==='') {
        $user=profile($db,$login) ?? failAuth(401);
        echo encodeData(array_keys(array_intersect(CONTENT_RIGHTS,$user['rights'])));
        exit;
    }
    if (!is_string($key) || !isset(CONTENT_RIGHTS[$key])) failAuth(404);
    $right=CONTENT_RIGHTS[$key];
    requireRight($db,$right);
    if ($method==='POST') $result=saveContent($db,$key,$right);
    elseif ($method==='GET') $result=contentState($db,$key);
    else { header('Allow: GET, POST'); failAuth(405); }
    echo encodeData($result);
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    error_log('Content API: '.get_class($e));
    failAuth(503);
}
