<?php
declare(strict_types=1);
require_once __DIR__.'/runtime.php';

const SECTIONS = ['resortInfo','hero','rooms','medicalPrograms','testimonials',
    'faqs','news','images','extraImages','videos','services','gallery',
    'galleryCategories','documents'];

function siteLock(){
    static $lock;
    if(!isset($lock)){
        $folder=siteOption('SITE_BACKUP_DIR') ?: dirname(__DIR__).'/var/backups';
        if(!is_dir($folder)&&!mkdir($folder,0700,true)&&!is_dir($folder))throw new RuntimeException();
        $lock=fopen($folder.'/.site.lock','c');
        if(!$lock||!flock($lock,LOCK_SH))throw new RuntimeException();
    }
    return $lock;
}

function database(): PDO {
    if(PHP_SAPI!=='cli')siteLock();
    $dsn = siteOption('SITE_DSN');
    if (!$dsn) {
        $dir = dirname(__DIR__).'/var';
        if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
            throw new RuntimeException('Cannot create storage');
        }
        $dsn = 'sqlite:'.$dir.'/site.sqlite';
    }
    return new PDO($dsn, siteOption('SITE_USER') ?: null, siteOption('SITE_PASSWORD') ?: null,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]);
}

function encodeData(mixed $value): string {
    return json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
}

function importSite(PDO $db, string $raw): void {
    $source = json_decode($raw, false, 512, JSON_THROW_ON_ERROR);
    $suffix = $db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql'
        ? ' ENGINE=InnoDB DEFAULT CHARSET=utf8mb4' : '';
    $db->exec('CREATE TABLE IF NOT EXISTS site_sections (
        section_id VARCHAR(64) PRIMARY KEY, payload LONGTEXT NOT NULL,
        revision INTEGER NOT NULL DEFAULT 1)'.$suffix);
    $db->beginTransaction();
    try {
        if ($db->query('SELECT COUNT(*) FROM site_sections')->fetchColumn() > 0) {
            throw new RuntimeException('База уже заполнена. Импорт отменён.');
        }
        $insert = $db->prepare('INSERT INTO site_sections(section_id,payload) VALUES (?,?)');
        foreach (SECTIONS as $key) {
            $value = $source->$key ?? null;
            if (!is_array($value) && !is_object($value)) {
                throw new RuntimeException("Некорректный раздел $key");
            }
            $json = encodeData($value);
            if (preg_match('/"(password|credentials|users|token|secret)"\s*:/i', $json)) {
                throw new RuntimeException("Проверьте закрытые поля в $key");
            }
            $insert->execute([$key, $json]);
        }
        $db->commit();
    } catch (Throwable $e) {
        $db->rollBack();
        throw $e;
    }
}

function publishedData(PDO $db): array {
    $data = [];
    foreach ($db->query('SELECT section_id,payload FROM site_sections') as $row) {
        $key = $row['section_id'];
        if ($key==='pages' || in_array($key, SECTIONS, true)) {
            $data[$key] = json_decode($row['payload'], false, 512, JSON_THROW_ON_ERROR);
        }
    }
    if (array_diff(SECTIONS,array_keys($data))) throw new RuntimeException('Incomplete import');
    return $data;
}
