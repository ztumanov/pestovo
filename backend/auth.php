<?php
declare(strict_types=1);
require_once __DIR__.'/core.php';
require_once __DIR__.'/access.php';

function installAuth(PDO $db): void {
    $suffix = $db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql'
        ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';
    $db->exec('CREATE TABLE IF NOT EXISTS staff (
        login VARCHAR(48) PRIMARY KEY, digest VARCHAR(255) NOT NULL,
        generation INTEGER NOT NULL DEFAULT 1)'.$suffix);
    installAccess($db);
    $db->exec('CREATE TABLE IF NOT EXISTS login_limits (
        bucket VARCHAR(64) PRIMARY KEY, attempts INTEGER NOT NULL, expires INTEGER NOT NULL)'.$suffix);
}

function validLogin(string $name): bool {
    return preg_match('/^[a-z0-9][a-z0-9._-]{2,47}$/D', $name) === 1;
}

function failAuth(int $code): never {
    http_response_code($code);
    exit(encodeData(['error'=>$code]));
}

function startStaffSession(): void {
    header('Cache-Control: no-store');
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    $secure = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off' && $_SERVER['HTTPS'] !== '';
    if (!$secure && !(PHP_SAPI === 'cli-server' && $_SERVER['REMOTE_ADDR'] === '127.0.0.1'
        && preg_match('/^127\.0\.0\.1(:[0-9]+)?$/D', $_SERVER['HTTP_HOST'] ?? ''))) failAuth(403);
    $dir = (siteOption('SITE_SESSION_DIR') ?: dirname(__DIR__).'/var/sessions');
    if (!is_dir($dir) && !mkdir($dir,0700,true) && !is_dir($dir)) throw new RuntimeException();
    session_save_path($dir);
    session_name($secure ? '__Host-YPStaff' : 'YPStaff');
    session_set_cookie_params(['path'=>'/', 'domain'=>'', 'secure'=>$secure,
        'httponly'=>true, 'samesite'=>'Strict', 'lifetime'=>0]);
    if (!session_start(['use_strict_mode'=>1,'use_only_cookies'=>1,'use_trans_sid'=>0,
        'gc_maxlifetime'=>1800,'cache_limiter'=>''])) throw new RuntimeException();
    $_SESSION['csrf'] ??= bin2hex(random_bytes(32));
}

function resetStaffSession(): void {
    $_SESSION = [];
    if (!session_regenerate_id(true)) throw new RuntimeException();
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}

function currentStaff(PDO $db): ?string {
    if (!isset($_SESSION['login'])) return null;
    $q = $db->prepare('SELECT generation FROM staff WHERE login=? AND blocked=0');
    $q->execute([$_SESSION['login']]);
    if (time()-$_SESSION['active'] >= 1800 || time()-$_SESSION['started'] >= 28800
        || (int)$q->fetchColumn() !== $_SESSION['generation']) {
        resetStaffSession();
        return null;
    }
    $_SESSION['active'] = time();
    return $_SESSION['login'];
}

function requireStaff(PDO $db): string {
    return currentStaff($db) ?? failAuth(401);
}

function staffPost(): array {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') failAuth(405);
    if (!hash_equals($_SESSION['csrf'], $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '')) failAuth(403);
    if (strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0])) !== 'application/json') failAuth(415);
    $raw = file_get_contents('php://input',false,null,0,4097);
    if (strlen($raw)>4096) failAuth(413);
    $body = json_decode($raw,true,8);
    if (!is_array($body)) failAuth(400);
    return $body;
}

// Reserve before password verification so simultaneous requests count too.
function reserveAttempt(PDO $db, string $key, int $max): void {
    $now = time();
    $db->prepare('DELETE FROM login_limits WHERE expires <= ?')->execute([$now]);
    $sql = 'INSERT INTO login_limits(bucket,attempts,expires) VALUES (?,1,?) ';
    $sql .= $db->getAttribute(PDO::ATTR_DRIVER_NAME)==='mysql'
        ? 'ON DUPLICATE KEY UPDATE attempts=attempts+1'
        : 'ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1';
    $db->prepare($sql)->execute([$key,$now+900]);
    $q = $db->prepare('SELECT attempts,expires FROM login_limits WHERE bucket=?');
    $q->execute([$key]);
    $row = $q->fetch();
    if (!$row || $row['attempts']>$max) {
        header('Retry-After: '.max(1,($row['expires'] ?? $now)-$now));
        failAuth(429);
    }
}

function loginStaff(PDO $db, array $body): void {
    $login = $body['login'] ?? null;
    $password = $body['password'] ?? null;
    if (!is_string($login) || !is_string($password) || str_contains($password,chr(0))
        || strlen($password)>72) failAuth(400);
    $login = strtolower(trim($login));
    if (!validLogin($login)) failAuth(401);
    reserveAttempt($db,hash('sha256','ip:'.$_SERVER['REMOTE_ADDR']),30);
    $key = hash('sha256','login:'.$login);
    reserveAttempt($db,$key,5);
    $q = $db->prepare("SELECT digest,generation FROM staff WHERE login=? AND blocked=0 AND staff_role IN ('admin','editor','moderator')");
    $q->execute([$login]);
    $row = $q->fetch();
    $dummy = '$2y$12$'.str_repeat('a',53);
    if (!password_verify($password,$row['digest'] ?? $dummy) || !$row) failAuth(401);
    $db->prepare('DELETE FROM login_limits WHERE bucket=?')->execute([$key]);
    resetStaffSession();
    $_SESSION += ['login'=>$login,'generation'=>(int)$row['generation'],'started'=>time(),'active'=>time()];
}
