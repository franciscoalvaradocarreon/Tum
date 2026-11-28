param(
    [string]$PgBin = "D:\Program Files\PostgreSQL\17\bin"
)

$root = Split-Path -Parent $PSScriptRoot
$data = Join-Path $root ".localdb"
$pgCtl = Join-Path $PgBin "pg_ctl.exe"

if (-not (Test-Path -LiteralPath $pgCtl)) {
    throw "No encuentro PostgreSQL en '$PgBin'."
}

& $pgCtl -D $data stop -m fast
