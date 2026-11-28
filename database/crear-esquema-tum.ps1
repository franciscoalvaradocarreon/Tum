param(
    [string]$PgBin = "D:\Program Files\PostgreSQL\17\bin",
    [string]$Database = "TUM",
    [string]$AdminUser = "postgres"
)

$ErrorActionPreference = "Stop"
$psql = Join-Path $PgBin "psql.exe"
$script = Join-Path $PSScriptRoot "crear-esquema-tum.sql"

if (-not (Test-Path -LiteralPath $psql)) {
    throw "No encuentro PostgreSQL en '$PgBin'."
}

Write-Host "Se pedirá la contraseña del usuario administrador '$AdminUser'."
& $psql -h 127.0.0.1 -p 5432 -U $AdminUser -d $Database -f $script
