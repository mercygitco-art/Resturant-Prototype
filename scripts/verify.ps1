$ErrorActionPreference = "Stop"

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$frontendDirectory = Join-Path $repositoryRoot "FrontEnd"
$testProject = Join-Path $repositoryRoot "Resturant Backend\Sorrel.Api.Tests\Sorrel.Api.Tests.csproj"
$containerName = "sorrel-verify-$([Guid]::NewGuid().ToString('N').Substring(0, 12))"
$composeProject = "sorrel-verify-$([Guid]::NewGuid().ToString('N').Substring(0, 12))"
$containerStarted = $false
$composeStarted = $false
$environmentKeys = @(
  "SORREL_TEST_CONNECTION_STRING",
  "SORREL_DOMAIN",
  "SORREL_IMAGE_PREFIX",
  "SORREL_IMAGE_TAG",
  "WEB_BIND_ADDRESS",
  "HTTP_PORT",
  "HTTPS_PORT",
  "APP_NETWORK_SUBNET",
  "APP_PROXY_IP",
  "APP_API_IP",
  "APP_DATABASE_IP",
  "POSTGRES_DB",
  "POSTGRES_USER",
  "POSTGRES_PASSWORD",
  "JWT_SIGNING_KEY",
  "BOOTSTRAP_ADMIN_USERNAME",
  "BOOTSTRAP_ADMIN_PASSWORD",
  "RESTAURANT_TIME_ZONE"
)
$previousEnvironment = @{}
foreach ($key in $environmentKeys) {
  $previousEnvironment[$key] = [Environment]::GetEnvironmentVariable($key, "Process")
}

function Invoke-CheckedCommand {
  param(
    [Parameter(Mandatory = $true)][string]$Command,
    [Parameter(Mandatory = $true)][string[]]$Arguments,
    [Parameter(Mandatory = $true)][string]$Step
  )

  & $Command @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$Step failed with exit code $LASTEXITCODE."
  }
}

function New-RandomBase64 {
  param([Parameter(Mandatory = $true)][int]$ByteCount)

  $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
  try {
    $bytes = New-Object byte[] $ByteCount
    $generator.GetBytes($bytes)
    return [Convert]::ToBase64String($bytes)
  }
  finally {
    $generator.Dispose()
  }
}

function Get-FreeTcpPort {
  $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
  try {
    $listener.Start()
    return $listener.LocalEndpoint.Port
  }
  finally {
    $listener.Stop()
  }
}

try {
  foreach ($command in @("docker", "dotnet", "node", "npm")) {
    if (-not (Get-Command $command -ErrorAction SilentlyContinue)) {
      throw "Required command '$command' was not found on PATH."
    }
  }

  Invoke-CheckedCommand "docker" @("info", "--format", "{{.ServerVersion}}") "Docker engine check"
  Invoke-CheckedCommand "docker" @("compose", "version") "Docker Compose check"

  $databaseName = "sorrel_verify"
  $databaseUser = "sorrel_verify"
  $databasePassword = New-RandomBase64 32

  Invoke-CheckedCommand "docker" @(
    "run", "--detach",
    "--name", $containerName,
    "--env", "POSTGRES_DB=$databaseName",
    "--env", "POSTGRES_USER=$databaseUser",
    "--env", "POSTGRES_PASSWORD=$databasePassword",
    "--publish", "127.0.0.1::5432",
    "postgres:18"
  ) "Starting disposable PostgreSQL 18"
  $containerStarted = $true

  $publishedPort = $null
  for ($attempt = 0; $attempt -lt 60; $attempt++) {
    $portOutput = & docker port $containerName "5432/tcp"
    if ($LASTEXITCODE -eq 0 -and $portOutput -match ":(\d+)\s*$") {
      $publishedPort = $Matches[1]
      break
    }

    $containerState = & docker inspect --format "{{.State.Status}}" $containerName 2>$null
    if ($LASTEXITCODE -eq 0 -and $containerState -eq "exited") {
      & docker logs $containerName
      throw "The disposable PostgreSQL container exited during startup."
    }
    Start-Sleep -Seconds 1
  }
  if (-not $publishedPort) {
    throw "Could not determine the host port assigned to disposable PostgreSQL."
  }

  $databaseReady = $false
  for ($attempt = 0; $attempt -lt 60; $attempt++) {
    & docker exec $containerName pg_isready --username $databaseUser --dbname $databaseName *> $null
    if ($LASTEXITCODE -eq 0) {
      $databaseReady = $true
      break
    }
    Start-Sleep -Seconds 1
  }
  if (-not $databaseReady) {
    & docker logs $containerName
    throw "Disposable PostgreSQL did not become ready within 60 seconds."
  }

  $env:SORREL_TEST_CONNECTION_STRING = "Host=127.0.0.1;Port=$publishedPort;Database=$databaseName;Username=$databaseUser;Password=$databasePassword"
  Invoke-CheckedCommand "dotnet" @(
    "test", $testProject, "--configuration", "Release"
  ) "PostgreSQL-backed API and unit tests"

  Push-Location $frontendDirectory
  try {
    Invoke-CheckedCommand "npm" @("ci") "Installing locked frontend dependencies"
    Invoke-CheckedCommand "npm" @("test") "Running frontend unit and component tests"
    Invoke-CheckedCommand "npm" @("run", "build") "Building the frontend"
    Invoke-CheckedCommand "npx" @("playwright", "install", "chromium", "firefox", "webkit") "Installing Playwright browser engines"
    Invoke-CheckedCommand "npm" @("run", "test:e2e") "Running browser end-to-end tests"
  }
  finally {
    Pop-Location
  }

  $env:SORREL_DOMAIN = "restaurant.example.com"
  $env:SORREL_IMAGE_PREFIX = "ghcr.io/mercygitco-art/resturant-prototype"
  $env:SORREL_IMAGE_TAG = $composeProject
  $env:POSTGRES_DB = "sorrel_restaurant"
  $env:POSTGRES_USER = "sorrel_app"
  $env:POSTGRES_PASSWORD = New-RandomBase64 32
  $env:JWT_SIGNING_KEY = New-RandomBase64 48
  $env:BOOTSTRAP_ADMIN_USERNAME = "verify-admin"
  $env:BOOTSTRAP_ADMIN_PASSWORD = New-RandomBase64 24
  $env:RESTAURANT_TIME_ZONE = "America/New_York"
  $env:WEB_BIND_ADDRESS = "127.0.0.1"
  $env:HTTP_PORT = Get-FreeTcpPort
  $env:HTTPS_PORT = Get-FreeTcpPort
  while ($env:HTTPS_PORT -eq $env:HTTP_PORT) {
    $env:HTTPS_PORT = Get-FreeTcpPort
  }
  $networkOctet = Get-Random -Minimum 1 -Maximum 255
  $env:APP_NETWORK_SUBNET = "172.30.$networkOctet.0/24"
  $env:APP_PROXY_IP = "172.30.$networkOctet.2"
  $env:APP_API_IP = "172.30.$networkOctet.3"
  $env:APP_DATABASE_IP = "172.30.$networkOctet.4"
  $env:SORREL_DOMAIN = "localhost"

  Push-Location $repositoryRoot
  try {
    Invoke-CheckedCommand "docker" @("compose", "-p", $composeProject, "config", "--quiet") "Docker Compose configuration validation"
    $composeStarted = $true
    Invoke-CheckedCommand "docker" @(
      "compose", "-p", $composeProject,
      "up", "--build", "--detach", "--wait", "--wait-timeout", "180"
    ) "Starting isolated Docker Compose stack"

    $resolveHost = "localhost:$($env:HTTPS_PORT):127.0.0.1"
    $healthUrl = "https://localhost:$($env:HTTPS_PORT)/health/ready"
    $stackReady = $false
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
      & curl.exe --silent --output NUL --fail --insecure --resolve $resolveHost $healthUrl
      if ($LASTEXITCODE -eq 0) {
        $stackReady = $true
        break
      }
      Start-Sleep -Seconds 1
    }
    if (-not $stackReady) {
      & docker compose -p $composeProject logs
      Invoke-CheckedCommand "curl.exe" @(
        "--silent", "--show-error", "--fail", "--insecure", "--resolve", $resolveHost,
        "--output", "NUL", "--write-out", "Compose HTTPS readiness: HTTP %{http_code}`n", $healthUrl
      ) "Checking deployed HTTPS readiness endpoint"

      $liveUrl = "https://localhost:$($env:HTTPS_PORT)/health/live"
      Invoke-CheckedCommand "curl.exe" @(
        "--silent", "--show-error", "--fail", "--insecure", "--resolve", $resolveHost,
        "--output", "NUL", "--write-out", "Compose HTTPS liveness: HTTP %{http_code}`n", $liveUrl
      ) "Checking deployed HTTPS liveness endpoint"

      $httpsHeaders = & curl.exe --silent --show-error --insecure --resolve $resolveHost --dump-header - --output NUL "https://localhost:$($env:HTTPS_PORT)/"
      if ($LASTEXITCODE -ne 0) {
        throw "Could not read HTTPS response headers from the deployed frontend."
      }
      $httpsHeaderText = $httpsHeaders -join "`n"
      foreach ($header in @(
        "(?im)^strict-transport-security:",
        "(?im)^content-security-policy:",
        "(?im)^x-content-type-options:\s*nosniff"
      )) {
        if (-not [regex]::IsMatch($httpsHeaderText, $header)) {
          throw "The deployed frontend is missing required HTTPS security header matching '$header'."
        }
      }

      $httpResolveHost = "localhost:$($env:HTTP_PORT):127.0.0.1"
      $httpResult = & curl.exe --silent --show-error --resolve $httpResolveHost --output NUL --write-out "%{http_code}|%{redirect_url}" "http://localhost:$($env:HTTP_PORT)/"
      if ($LASTEXITCODE -ne 0 -or $httpResult -notmatch "^(301|302|307|308)\|https://localhost:$($env:HTTPS_PORT)/") {
        throw "The deployed HTTP endpoint did not redirect to HTTPS: $httpResult"
      }
    }

    Invoke-CheckedCommand "curl.exe" @(
      "--silent", "--show-error", "--fail", "--insecure", "--resolve", $resolveHost,
      "--output", "NUL", "--write-out", "Compose HTTPS readiness: HTTP %{http_code}`n", $healthUrl
    ) "Checking deployed HTTPS readiness endpoint"
  }
  finally {
    if ($composeStarted) {
      & docker compose -p $composeProject down --volumes --remove-orphans --rmi all
      if ($LASTEXITCODE -ne 0) {
        Write-Warning "Could not fully remove isolated Compose project '$composeProject'."
      }
    }
    Pop-Location
  }

  Write-Output "Verification passed: PostgreSQL tests, frontend tests, multi-engine browser tests, HTTPS redirects and headers, and isolated Docker Compose deployment."
}
finally {
  if ($containerStarted) {
    & docker rm --force $containerName
    if ($LASTEXITCODE -ne 0) {
      Write-Warning "Could not remove disposable PostgreSQL container '$containerName'."
    }
  }

  foreach ($key in $environmentKeys) {
    [Environment]::SetEnvironmentVariable($key, $previousEnvironment[$key], "Process")
  }
}
