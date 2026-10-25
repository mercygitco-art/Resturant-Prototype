$ErrorActionPreference = "Stop"

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$environmentFile = Join-Path $repositoryRoot ".env"

if (-not (Test-Path -LiteralPath $environmentFile)) {
  throw "Create .env from .env.example and replace its placeholder values before starting the stack."
}

$environment = @{}
foreach ($line in Get-Content -LiteralPath $environmentFile) {
  if ($line -match '^\s*([^#=\s]+)\s*=\s*(.*)$') {
    $environment[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'")
  }
}

function Assert-Secret {
  param(
    [Parameter(Mandatory = $true)][string]$Name,
    [Parameter(Mandatory = $true)][int]$MinimumBytes,
    [Parameter(Mandatory = $true)][bool]$Required
  )

  $value = $environment[$Name]
  if ([string]::IsNullOrWhiteSpace($value)) {
    if ($Required) {
      throw "$Name must be set in .env."
    }
    return
  }

  if (([Text.Encoding]::UTF8.GetByteCount($value) -lt $MinimumBytes) -or
    ($value -match '(?i)replace[-_ ]?with|change[-_ ]?me|your[-_ ]|placeholder|example|<[^>]+>|^todo(?:[-_ ]|$)')) {
    throw "$Name must contain at least $MinimumBytes bytes and must not be a placeholder."
  }
}

Assert-Secret "POSTGRES_PASSWORD" 16 $true
Assert-Secret "JWT_SIGNING_KEY" 32 $true
Assert-Secret "BOOTSTRAP_ADMIN_PASSWORD" 12 $false

foreach ($name in @("POSTGRES_DB", "POSTGRES_USER", "RESTAURANT_TIME_ZONE")) {
  if ([string]::IsNullOrWhiteSpace($environment[$name])) {
    throw "$name must be set in .env."
  }
}

if ($environment["SORREL_DOMAIN"] -match '(?i)example\.com|placeholder|replace[-_ ]?with') {
  throw "Set SORREL_DOMAIN to your real deployment domain, or localhost for local development."
}

Push-Location $repositoryRoot
try {
  & docker compose config --quiet
  if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose configuration validation failed with exit code $LASTEXITCODE."
  }

  & docker compose up --build --detach
  if ($LASTEXITCODE -ne 0) {
    throw "Docker Compose startup failed with exit code $LASTEXITCODE."
  }
}
finally {
  Pop-Location
}
