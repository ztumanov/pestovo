<?php
declare(strict_types=1);

function siteConfig(): array {
    static $config;
    if (isset($config)) return $config;
    $root=dirname(__DIR__);
    $path=$root.'/hosting.local.php';
    if (!is_file($path)) {
        if (is_file($root.'/HOST-0.release') || !in_array(PHP_SAPI,['cli','cli-server'],true)) {
            throw new RuntimeException('Hosting configuration required');
        }
        return $config=[];
    }
    $values=require $path;
    foreach (['host','database','username','password'] as $name) {
        if (!is_string($values[$name]??null) || trim($values[$name])==='') throw new RuntimeException('Invalid hosting configuration');
    }
    if (!filter_var($values['host'],FILTER_VALIDATE_DOMAIN,FILTER_FLAG_HOSTNAME)
        || !preg_match('/^[a-zA-Z0-9_-]+$/D',$values['database'])
        || !preg_match('/^[a-zA-Z0-9.-]+$/D',$values['mysql_host']??'')
        || $values['password']==='CHANGE_ME') throw new RuntimeException('Check hosting settings');
    $dir=$root.'/var';
    foreach ([$dir,$dir.'/media',$dir.'/sessions',$dir.'/backups'] as $folder) {
        if (is_link($folder)) throw new RuntimeException('Private directory must not be a symlink');
    }
    return $config=[
        'host'=>strtolower($values['host']),
        'SITE_DSN'=>'mysql:host='.$values['mysql_host'].';dbname='.$values['database'].';charset=utf8mb4',
        'SITE_USER'=>$values['username'],'SITE_PASSWORD'=>$values['password'],
        'SITE_MEDIA_DIR'=>$dir.'/media','SITE_SESSION_DIR'=>$dir.'/sessions','SITE_BACKUP_DIR'=>$dir.'/backups',
        'SITE_MEDIA_QUOTA'=>2000000000,'SITE_BACKUP_QUOTA'=>6000000000,
    ];
}

function siteOption(string $name): string|int|false {
    return siteConfig()[$name]??getenv($name);
}

function siteRequestStatus(array $server,array $config): int {
    $host=strtolower($server['HTTP_HOST']??'');
    if (!$config) {
        return PHP_SAPI==='cli-server' && ($server['REMOTE_ADDR']??'')==='127.0.0.1'
            && preg_match('/^127\.0\.0\.1(:[0-9]+)?$/D',$host) ? 200 : 403;
    }
    if (!in_array($host,[$config['host'],$config['host'].':443'],true)) return 400;
    if (!in_array(strtolower($server['HTTPS']??''),['on','1'],true)) return 403;
    return 200;
}

if (PHP_SAPI!=='cli') {
    ini_set('display_errors','0');
    header_remove('X-Powered-By');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
    header('Cache-Control: no-store');
    if (str_starts_with($_SERVER['SCRIPT_NAME']??'','/api/')) {
        header('Content-Type: application/json; charset=utf-8');
        header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
    }
    try {
        $config=siteConfig();
        $status=siteRequestStatus($_SERVER,$config);
        if ($config && realpath($_SERVER['DOCUMENT_ROOT']??'')!==realpath(dirname(__DIR__).'/public')) $status=503;
    } catch (Throwable $e) {
        error_log('Site configuration unavailable');
        $status=503;
    }
    if ($status!==200) {
        http_response_code($status);
        exit('{"error":'.$status.'}');
    }
    if ($config) header('Strict-Transport-Security: max-age=86400');
    unset($config,$status);
} else {
    siteConfig();
}
