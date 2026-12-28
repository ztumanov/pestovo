@echo off
cd /d "%~dp0"
.runtime\php\php.exe -n -d extension_dir=.runtime/php/ext -d extension=pdo_sqlite -d extension=pdo_mysql -d extension=fileinfo -d extension=zip -d extension=gd -d upload_max_filesize=100M -d post_max_size=102M -d memory_limit=256M %*

