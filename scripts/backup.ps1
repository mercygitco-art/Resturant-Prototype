param(
  [int]$RetentionDays = 14
)

$ErrorActionPreference = "Stop"
$repositoryRoot = Split-Path -Parent $PSScriptRoot
$backupDirectory = Join-Path $repositoryRoot "backups"

if ($RetentionDays -lt 1) {
  throw "RetentionDays must be at least 1."
}

if (-not (Test-Path (Join-Path $repositoryRoot ".env"))) {
  throw "Create .env from .env.example before creating a database backup."
}

New-Item -ItemType Directory -Path $backupDirectory -Force | Out-Null
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupPath = Join-Path $backupDirectory "sorrel-$timestamp.dump"
$backupName = "sorrel-$timestamp.dump"
$containerPath = "/backups/$backupName"

Push-Location $repositoryRoot
try {
  & docker compose exec -T db sh -c "pg_dump -U `"`$POSTGRES_USER`" -Fc `"`$POSTGRES_DB`" -f $containerPath"
  if ($LASTEXITCODE -ne 0) {
    throw "PostgreSQL backup failed with exit code $LASTEXITCODE."
  }

  & docker compose exec -T db sh -c "pg_restore --list $containerPath"
  if ($LASTEXITCODE -ne 0) {
    throw "The generated PostgreSQL backup could not be verified."
  }

  & docker compose cp "db:$containerPath" $backupPath
  if ($LASTEXITCODE -ne 0) {
    throw "The verified database backup could not be copied out of the database container."
  }

  & docker compose exec -T db sh -c "find /backups -type f -name 'sorrel-*.dump' -mtime +$RetentionDays -delete"
  if ($LASTEXITCODE -ne 0) {
    throw "Old database backups could not be pruned from the backup volume."
  }
}
finally {
  Pop-Location
}

Get-ChildItem -LiteralPath $backupDirectory -Filter "sorrel-*.dump" -File |
  Where-Object { $_.LastWriteTimeUtc -lt [DateTime]::UtcNow.AddDays(-$RetentionDays) } |
  Remove-Item -Force

Write-Output "Verified database backup: $backupPath"
