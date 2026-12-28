param(
 [ValidateSet('create','reset','revoke')][string]$Action='create',
 [string]$Login='admin'
)
$ErrorActionPreference='Stop'
$php=Join-Path $PSScriptRoot '.runtime/php'
$cli=Join-Path $PSScriptRoot 'backend/staff.php'
$options=@('-n','-d',"extension_dir=$php/ext",'-d','extension=pdo_sqlite','-d','extension=pdo_mysql',$cli,$Action,$Login)
if ($Action -eq 'revoke') {
    & "$php/php.exe" @options
} else {
    $one=Read-Host 'Пароль (от 15 символов, до 72 байт UTF-8)' -AsSecureString
    $two=Read-Host 'Повторите пароль' -AsSecureString
    try {
        $OutputEncoding=[Text.UTF8Encoding]::new($false)
        $value=[Net.NetworkCredential]::new('',$one).Password
        if ($value -cne [Net.NetworkCredential]::new('',$two).Password) {throw 'Пароли не совпадают'}
        $value | & "$php/php.exe" @options
    } finally { $value=$null; $one.Dispose(); $two.Dispose() }
}
if ($LASTEXITCODE) {throw "Ошибка $LASTEXITCODE. Проверьте логин, длину пароля и наличие учётной записи."}
