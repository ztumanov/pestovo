<?php
require __DIR__.'/core.php';
function check(bool $ok): void {
    if (!$ok) throw new Exception('Test failed');
}
$db = new PDO('sqlite::memory:');
$raw = file_get_contents(dirname(__DIR__).'/pestovo-main/public/site-data.json');
$source = json_decode($raw);
$bad = clone $source;
unset($bad->documents);
try { importSite($db, encodeData($bad)); } catch (RuntimeException $e) {}
check((int)$db->query('SELECT COUNT(*) FROM site_sections')->fetchColumn() === 0);
importSite($db, $raw);
$data = publishedData($db);
foreach (SECTIONS as $key) check(encodeData($source->$key) === encodeData($data[$key]));
check(!isset($data['users']) && !str_contains(encodeData($data), '"password"'));
$db->exec('UPDATE site_sections SET revision=2');
$blocked = false;
try { importSite($db, $raw); } catch (RuntimeException $e) { $blocked = true; }
check($blocked && (int)$db->query('SELECT MIN(revision) FROM site_sections')->fetchColumn() === 2);
echo "OK: rollback, content parity, credentials excluded, repeat import blocked\n";
