<?php
ini_set('display_errors','0');
require dirname(__DIR__,2).'/backend/content.php';
try {
    startStaffSession();
    $db=database();
    $user=profile($db,requireStaff($db)) ?? failAuth(401);
    $keys=array_intersect(CONTENT_RIGHTS,$user['rights']);
    $items=[];
    foreach ($db->query('SELECT s.section_id,s.revision,s.payload,h.operation,h.author,h.occurred
        FROM site_sections s LEFT JOIN content_history h ON h.section_id=s.section_id AND h.revision=s.revision
        ORDER BY h.occurred DESC') as $row){
        $key=$row['section_id'];
        if(!isset($keys[$key]))continue;
        $data=json_decode($row['payload']);
        $items[$key]=['count'=>is_array($data)?count($data):1,'revision'=>(int)$row['revision'],
            'draft'=>in_array($row['operation'],['draft','restore'],true),'author'=>$row['author'],'time'=>$row['occurred']];
    }
    $pending=isset($keys['testimonials'])?(int)$db->query('SELECT COUNT(*) FROM review_queue')->fetchColumn():null;
    echo encodeData(['items'=>$items,'pending'=>$pending]);
}catch(Throwable $e){failAuth(503);}
