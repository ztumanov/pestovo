<?php
require_once dirname(__DIR__,2).'/backend/runtime.php';
header('X-Robots-Tag: noindex, nofollow');
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
header('Cache-Control: no-store');
?>
<!doctype html>
<html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Вход для сотрудников · Ясная Поляна</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#eef2ec;color:#123e34;font:16px/1.5 system-ui;display:grid;place-items:center;min-height:100svh;padding:18px}
main{width:min(440px,100%);background:white;border-top:4px solid #b39457;padding:clamp(24px,6vw,44px);box-shadow:0 12px 50px #19382812}
small{letter-spacing:.13em;text-transform:uppercase;font-size:12px}h1{font:32px Georgia;margin:12px 0 28px}
input,button{display:block;width:100%;padding:12px;font:inherit;border:1px solid #aebfb7;border-radius:6px;margin:6px 0 18px}
button{color:white;background:#125343;cursor:pointer}button+button{color:#125343;background:white}button:disabled{opacity:.55}
#status{color:#933622}p{overflow-wrap:anywhere}
.wide{width:min(820px,100%)}.row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.row>:first-child{flex:1;min-width:145px;overflow-wrap:anywhere}.row button{width:auto;margin:0;padding:9px 14px}
.member,details{border-top:1px solid #dae2dd;padding:16px 0;margin-top:12px;overflow-wrap:anywhere}
summary{cursor:pointer;font-weight:600}select{display:block;width:100%;padding:10px;font:inherit;margin:5px 0 16px}
fieldset{border:1px solid #aebfb7;margin:12px 0;display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px}
input[type=checkbox]{display:inline;width:18px;height:18px;margin:6px;vertical-align:middle;accent-color:#125343}
#editor form{padding:18px;background:#f3f6f2;margin:16px 0}#editor label{display:block;margin:6px 0}
#staffMessage{position:sticky;top:0;background:#fff;color:#87341f;font-weight:600;z-index:1}
#cms{border-block:1px solid #d5ded6;margin:22px 0;padding-bottom:24px}
#cms textarea{width:100%;display:block;font:inherit;padding:12px;border:1px solid #aebfb7;border-radius:6px;resize:vertical;margin:5px 0 16px}
#cms summary{overflow-wrap:anywhere;padding-bottom:12px}
#cms label{display:block}#cms [role=status]{color:#894120;position:sticky;top:0;background:white;z-index:3}
.tools{display:flex;flex-wrap:wrap;gap:6px;padding:10px 0;background:white}
.tools button{width:auto;margin:0;padding:8px 12px;font-size:14px}
.sticky{position:sticky;top:24px;z-index:2}
#library{width:min(1040px,96vw);max-height:92dvh;border:0;border-top:4px solid #b39457;color:inherit;padding:clamp(16px,3vw,34px)}
#library::backdrop{background:#102e28a8}
#library progress{width:100%;accent-color:#125343}
#library .drop{display:block;text-align:center;padding:20px;margin:12px 0;border:2px dashed #85a99d;border-radius:10px;background:#f3f8f6}
#library .over{background:#d3eee3}
#library input[type=file]{border:none;max-width:380px;margin:8px auto}
#library select{width:auto}#library [role=status]{overflow-wrap:anywhere;color:#734322}
.mediaGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(224px,100%),1fr));gap:16px;margin-top:12px}
.mediaGrid article{border:1px solid #d5ded6;border-radius:10px;overflow-wrap:anywhere;padding:14px;font-size:14px}
.mediaGrid img,.mediaGrid b{display:grid;place-items:center;object-fit:contain;background:#eef3ed;width:100%;height:130px;font:26px Georgia;margin-bottom:12px}
.mediaGrid button{padding:7px;margin:6px 0}.mediaGrid a{display:block;padding:8px 0;color:#125343}
</style>
<link rel="stylesheet" href="desk.css"><main><div id="signin"><img width="58" src="/fts-emblem.svg" alt=""><small>Санаторий «Ясная Поляна»</small>
<h1>Кабинет сотрудника</h1>
<form hidden method="post">
<label>Логин<input name="login" autocomplete="username" required maxlength="48"></label>
<label>Пароль<input type="password" name="password" autocomplete="current-password" required></label>
<button>Войти</button></form>
</div>
<div id="status" role="status">Проверяем сеанс…</div>
<div id="desk" hidden>
<aside><div class="brand"><img width="42" src="/fts-emblem.svg" alt="">Ясная Поляна</div><nav id="rail"></nav></aside>
<div id="work"><header><button id="toggleRail">Меню</button><a href="/" target="_blank" rel="noopener">Открыть сайт ↗</a>
<section hidden><p></p><button id="logout">Выйти</button><button id="logoutAll">Выйти на всех устройствах</button></section>
</header><h1 id="deskTitle">Обзор</h1><div id="backups" hidden></div><div id="overview"></div><button id="openLibrary" hidden>Медиатека и документы</button><dialog id="library" aria-label="Медиатека"></dialog><div id="cms" hidden></div><div id="staffMessage" role="status"></div><div id="workspace" hidden></div></div></div></main><script src="staff.js"></script><script src="content.js"></script><script src="media.js"></script><script src="pages.js"></script><script src="backups.js"></script><script src="desk.js"></script><script src="login.js"></script></html>
