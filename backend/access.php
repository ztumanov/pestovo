<?php
declare(strict_types=1);

const RIGHTS = ['pages','news','documents','rooms','medical','services','media','reviews','settings'];
const ROLES = [
    'admin'=>RIGHTS,
    'editor'=>['news','documents','rooms','medical','services','media'],
    'moderator'=>['reviews']
];

function installAccess(PDO $db): void {
    $mysql = $db->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql';
    $columns = $mysql ? $db->query('SHOW COLUMNS FROM staff')->fetchAll(PDO::FETCH_COLUMN)
        : array_column($db->query('PRAGMA table_info(staff)')->fetchAll(),'name');
    $fields = ['staff_role'=>"VARCHAR(16) NOT NULL DEFAULT 'pending'",
        'grants_json'=>'TEXT', 'blocked'=>'INTEGER NOT NULL DEFAULT 0'];
    foreach ($fields as $column=>$definition) {
        if (!in_array($column,$columns,true)) $db->exec("ALTER TABLE staff ADD COLUMN $column $definition");
    }
    $id = $mysql ? 'BIGINT PRIMARY KEY AUTO_INCREMENT' : 'INTEGER PRIMARY KEY';
    $suffix = $mysql ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';
    $db->exec("CREATE TABLE IF NOT EXISTS staff_log (
        id $id, occurred INTEGER NOT NULL, actor VARCHAR(48) NOT NULL,
        subject VARCHAR(48) NOT NULL, operation VARCHAR(24) NOT NULL, details TEXT NOT NULL)$suffix");
    // Only the single pre-migration account can bootstrap the installation.
    if ((int)$db->query('SELECT COUNT(*) FROM staff')->fetchColumn()===1) {
        $db->exec("UPDATE staff SET staff_role='admin',generation=generation+1 WHERE staff_role='pending'");
    }
}

function profile(PDO $db, string $login): ?array {
    $q=$db->prepare('SELECT login,staff_role,grants_json,blocked,generation FROM staff WHERE login=?');
    $q->execute([$login]);
    $row=$q->fetch();
    if (!$row || $row['blocked'] || !isset(ROLES[$row['staff_role']])
        || (int)$row['generation']!==$_SESSION['generation']) return null;
    $role=$row['staff_role'];
    $rights=$role==='admin' ? RIGHTS : (json_decode($row['grants_json'] ?? 'null',true) ?? ROLES[$role]);
    return ['login'=>$login,'role'=>$role,'rights'=>array_values(array_intersect(RIGHTS,$rights))];
}

function requireRight(PDO $db,string $right): string {
    $login=requireStaff($db);
    $user=profile($db,$login) ?? failAuth(401);
    if ($right==='staff' ? $user['role']!=='admin' : !in_array($right,$user['rights'],true)) failAuth(403);
    return $login;
}

function recordAccess(PDO $db,string $actor,string $target,string $action,array $details=[]): void {
    $db->prepare('INSERT INTO staff_log(occurred,actor,subject,operation,details) VALUES(?,?,?,?,?)')
        ->execute([time(),$actor,$target,$action,encodeData($details)]);
}

function staffDirectory(PDO $db): array {
    $users=[];
    foreach ($db->query('SELECT login,staff_role,blocked,grants_json,generation FROM staff ORDER BY login') as $row) {
        $role=$row['staff_role'];
        $users[]=['login'=>$row['login'],'role'=>$role,'blocked'=>(bool)$row['blocked'],
            'version'=>(int)$row['generation'],'rights'=>json_decode($row['grants_json'] ?? 'null',true) ?? ROLES[$role] ?? []];
    }
    $events=$db->query('SELECT occurred,actor,subject,operation,details FROM staff_log ORDER BY id DESC LIMIT 100')->fetchAll(PDO::FETCH_ASSOC);
    return ['users'=>$users,'roles'=>ROLES,'events'=>$events];
}

function changeStaff(PDO $db,array $body): void {
    $action=$body['action'] ?? '';
    $name=$body['login'] ?? '';
    if (!is_string($name) || !validLogin($name) || !in_array($action,['create','update','revoke','reset'],true)) failAuth(400);
    $actor=requireRight($db,'staff');
    if ($name===$actor) failAuth(403);
    if ($action==='create' || $action==='reset') {
        $pass=$body['password'] ?? null;
        if (!is_string($pass) || !validPassword($pass)) failAuth(400);
        $digest=password_hash($pass,PASSWORD_BCRYPT,['cost'=>12]);
    }
    $details=[];
    if ($action==='create' || $action==='update') {
        $role=$body['role'] ?? '';
        $rights=$body['rights'] ?? null;
        $blocked=$body['blocked'] ?? false;
        if (!is_string($role) || !isset(ROLES[$role]) || !is_bool($blocked)
            || !is_array($rights) || !array_is_list($rights)) failAuth(400);
        foreach ($rights as $right) if (!in_array($right,RIGHTS,true)) failAuth(400);
        $rights=$role==='admin' ? RIGHTS : array_values(array_intersect(RIGHTS,$rights));
        $details=compact('role','rights','blocked');
    }
    $db->beginTransaction();
    // Serialize administrative changes before rechecking the actor's current access.
    $db->exec('UPDATE staff SET blocked=blocked');
    $actor=requireRight($db,'staff');
    if ($action==='create') {
        $q=$db->prepare('SELECT 1 FROM staff WHERE login=?');
        $q->execute([$name]);
        if ($q->fetchColumn()) failAuth(409);
        $db->prepare('INSERT INTO staff(login,digest,staff_role,grants_json,blocked) VALUES(?,?,?,?,?)')
            ->execute([$name,$digest,$role,encodeData($rights),(int)$blocked]);
    } else {
        $version=$body['version'] ?? null;
        if (!is_int($version)) failAuth(400);
        [$set,$args]=match($action) {
            'update'=>['staff_role=?,grants_json=?,blocked=?,',[$role,encodeData($rights),(int)$blocked]],
            'reset'=>['digest=?,',[$digest]],
            'revoke'=>['',[]]
        };
        $q=$db->prepare("UPDATE staff SET $set generation=generation+1 WHERE login=? AND generation=?");
        $q->execute([...$args,$name,$version]);
        if (!$q->rowCount()) failAuth(409);
    }
    recordAccess($db,$actor,$name,$action,$details);
    $db->commit();
}

function validPassword(string $pass): bool {
    return strlen($pass)<=72 && preg_match('/^.{15,}$/usD',$pass) && trim($pass)!=='' && !str_contains($pass,chr(0));
}

