param(
    [string]$PgBin = "D:\Program Files\PostgreSQL\17\bin"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$configFile = Join-Path $root "BackendJava\config\tum.properties"
$psql = Join-Path $PgBin "psql.exe"

if (-not (Test-Path -LiteralPath $configFile)) {
    throw "No encuentro $configFile. La base TUM debe estar configurada primero."
}
if (-not (Test-Path -LiteralPath $psql)) {
    throw "No encuentro PostgreSQL en '$PgBin'."
}

$config = @{}
Get-Content -LiteralPath $configFile | ForEach-Object {
    if ($_ -match '^\s*([^#=]+)=(.*)$') {
        $config[$matches[1].Trim()] = $matches[2].Trim()
    }
}

$env:PGPASSWORD = $config["spring.datasource.password"]
$sql = @"
SET search_path TO tum;
TRUNCATE TABLE comments, issue_labels, labels, issue_links, issue_history, issue_watchers, notifications, issues, sprints, project_members, project_status_transitions, project_statuses, project_versions, project_components, project_issue_types, workspace_invitations, password_reset_tokens, projects, workspace_members, workspaces, users
RESTART IDENTITY CASCADE;
"@

& $psql -w -h 127.0.0.1 -p 5432 -U User_app -d TUM -c $sql
Write-Host "Datos de TUM eliminados. Reinicia el backend para volver a sembrar la demo."
