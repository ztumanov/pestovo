<?php
ini_set('display_errors','0');
require dirname(__DIR__,2).'/backend/auth.php';
try {
    startStaffSession();
    $db=database();
    requireRight($db,'staff');
    if ($_SERVER['REQUEST_METHOD']==='POST') changeStaff($db,staffPost());
    elseif ($_SERVER['REQUEST_METHOD']!=='GET') {
        header('Allow: GET, POST');
        failAuth(405);
    }
    echo encodeData(staffDirectory($db));
} catch (Throwable $e) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    error_log('Staff directory: '.get_class($e));
    failAuth(503);
}
