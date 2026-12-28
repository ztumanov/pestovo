<?php
ini_set('display_errors','0');
require dirname(__DIR__,2).'/backend/auth.php';
try {
    startStaffSession();
    $db = database();
    if ($_SERVER['REQUEST_METHOD']==='POST') {
        $body = staffPost();
        switch ($body['action'] ?? '') {
            case 'login': loginStaff($db,$body); break;
            case 'logout': resetStaffSession(); break;
            case 'logoutAll':
                $name = requireStaff($db);
                $db->prepare('UPDATE staff SET generation=generation+1 WHERE login=?')->execute([$name]);
                resetStaffSession();
                break;
            default: failAuth(400);
        }
    } elseif ($_SERVER['REQUEST_METHOD']!=='GET') {
        header('Allow: GET, POST');
        failAuth(405);
    }
    $login=currentStaff($db);
    echo encodeData(['login'=>$login,'profile'=>$login ? profile($db,$login) : null,'csrf'=>$_SESSION['csrf']]);
} catch (Throwable $e) {
    error_log('Staff API failure: '.get_class($e));
    failAuth(503);
}

