param(
    [string]$PgBin = "D:\Program Files\PostgreSQL\17\bin",
    [int]$Port = 5433
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$data = Join-Path $root ".localdb"
$log = Join-Path $root ".localdb.log"
$pgCtl = Join-Path $PgBin "pg_ctl.exe"
$psql = Join-Path $PgBin "psql.exe"
$createdb = Join-Path $PgBin "createdb.exe"

if (-not (Test-Path -LiteralPath $pgCtl)) {
    throw "No encuentro PostgreSQL en '$PgBin'. Pasa la ruta correcta con -PgBin."
}

if (-not (Test-Path -LiteralPath (Join-Path $data "PG_VERSION"))) {
    Write-Host "Inicializando el clúster local de PostgreSQL en $data"
    New-Item -ItemType Directory -Force -Path $data | Out-Null
    $passwordFile = Join-Path $env:TEMP "tum-pg-password.txt"
    Set-Content -LiteralPath $passwordFile -Value "tum_dev_password" -NoNewline -Encoding ascii
    try {
        & (Join-Path $PgBin "initdb.exe") -D $data -U tum -A scram-sha-256 --pwfile=$passwordFile --encoding=UTF8
    }
    finally {
        Remove-Item -LiteralPath $passwordFile -Force -ErrorAction SilentlyContinue
    }
}

$env:PGPASSWORD = "tum_dev_password"
& $pgCtl -D $data status *> $null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Arrancando PostgreSQL en el puerto $Port"
    & $pgCtl -D $data -o "-p $Port" -l $log -w start
}

$databaseExists = & $psql -w -h 127.0.0.1 -p $Port -U tum -d postgres -tAc "select 1 from pg_database where datname = 'tum'"
if ($databaseExists -ne "1") {
    Write-Host "Creando la base de datos tum"
    & $createdb -w -h 127.0.0.1 -p $Port -U tum tum
}

Write-Host "PostgreSQL listo en 127.0.0.1:$Port (base: tum, usuario: tum)."
