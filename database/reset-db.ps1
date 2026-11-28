param(
    [string]$PgBin = "D:\Program Files\PostgreSQL\17\bin",
    [int]$Port = 5433
)

$ErrorActionPreference = "Stop"
$psql = Join-Path $PgBin "psql.exe"

if (-not (Test-Path -LiteralPath $psql)) {
    throw "No encuentro PostgreSQL en '$PgBin'."
}

$env:PGPASSWORD = "tum_dev_password"
& $psql -w -h 127.0.0.1 -p $Port -U tum -d tum -c @"
TRUNCATE TABLE comments, issue_labels, labels, issue_links, issue_history, issue_watchers, notifications, issues, sprints, project_members, project_status_transitions, project_statuses, project_versions, project_components, project_issue_types, workspace_invitations, password_reset_tokens, projects, workspace_members, workspaces, users
RESTART IDENTITY CASCADE;
"@

Write-Host "Datos eliminados. Detén y vuelve a arrancar el backend para sembrar la demo de nuevo."
