<?php
if (PHP_SAPI !== 'cli') exit;
require __DIR__.'/auth.php';
$db = database();
installAuth($db);
$action = $argv[1] ?? 'init';
if ($action === 'init') exit("OK\n");
$name = strtolower($argv[2] ?? '');
if (!validLogin($name)) exit(2);
$db->beginTransaction();
if ($action === 'revoke') {
    $q = $db->prepare('UPDATE staff SET generation=generation+1 WHERE login=?');
    $q->execute([$name]);
} elseif (in_array($action,['create','reset'],true)) {
    $pass = rtrim(fgets(STDIN) ?: '',"\r\n");
    if (strlen($pass)>72 || !preg_match('/^.{15,}$/usD',$pass) || trim($pass)==='' || str_contains($pass,chr(0))) exit(3);
    $hash = password_hash($pass,PASSWORD_BCRYPT,['cost'=>12]);
    $q = $db->prepare($action==='create'
        ? "INSERT INTO staff(digest,login,staff_role) VALUES (?,?,'admin')"
        : 'UPDATE staff SET digest=?,generation=generation+1 WHERE login=?');
    $q->execute([$hash,$name]);
} else exit(4);
if (!$q->rowCount()) exit(5);
recordAccess($db,'@console',$name,$action);
$db->commit();
echo "OK\n";

