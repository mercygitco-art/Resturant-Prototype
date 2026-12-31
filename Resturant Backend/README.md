# Sorrel backend

ASP.NET Core Web API for the restaurant prototype. It uses PostgreSQL through Entity Framework Core and seeds the prototype menu the first time it starts against an empty database.

## Requirements

- .NET 10 SDK
- PostgreSQL 18
- Node.js/npm for the React/Vite frontend

Install PostgreSQL 18 on Windows with:

```powershell
winget install --id PostgreSQL.PostgreSQL.18 --exact
```

The installer creates a `postgres` superuser and asks you to set its password. In a separate PowerShell window, connect with `psql -U postgres -h localhost -d postgres`, then create an application role and database:

```sql
CREATE ROLE sorrel_app LOGIN;
\password sorrel_app
CREATE DATABASE sorrel_restaurant OWNER sorrel_app;
\q
```

The Development connection string points to `localhost:5432`, database `sorrel_restaurant`, and role `sorrel_app`. Store the role password outside source control with .NET user secrets, or supply the full connection string with `ConnectionStrings__RestaurantDatabase`. Reservation dates and times use the restaurant's time zone. Set `Restaurant__TimeZone` to a valid Windows or IANA time-zone ID in deployment; local development defaults to the machine's time zone.

## Configure and run

Install the EF Core command-line tool once with `dotnet tool install --global dotnet-ef --version 10.0.4`.

From PowerShell in `Resturant Backend\Sorrel.Api`:

```powershell
cd "D:\My Projects\Resturant Prototype\Resturant Backend\Sorrel.Api"
dotnet user-secrets init
dotnet user-secrets set "Jwt:SigningKey" ([Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48)))
dotnet user-secrets set "Staff:BootstrapAdminUsername" "admin"
dotnet user-secrets set "Staff:BootstrapAdminPassword" "replace-this-with-a-unique-password-of-at-least-12-characters"
dotnet user-secrets set "ConnectionStrings:RestaurantDatabase" "Host=localhost;Port=5432;Database=sorrel_restaurant;Username=sorrel_app;Password=replace-with-the-role-password"
dotnet run
```

The API listens on `http://localhost:5080`. Run the frontend separately from `FrontEnd` with `npm run dev`; its reservation, menu, and pickup-order flows use that local API URL. The staff dashboard is linked from the site footer. Each staff member signs in with an individual account; admins can create and disable accounts and assign either the `Admin` or `Staff` role. Passwords use ASP.NET Core's password hasher, repeated failed logins trigger a temporary lockout, and access tokens expire after 15 minutes and remain in browser memory. Admins can manage menu items and staff; both roles can manage reservations and pickup orders. The bootstrap admin is created only when the database has no admin account. The old `Admin:Username` and `Admin:Password` settings remain a one-time bootstrap fallback for existing local setups. Remove bootstrap credentials from deployment after initial account creation. Startup rejects missing, short, or recognizable template secrets for the JWT key and database password; bootstrap admin passwords receive the same placeholder check before a new admin is created. Never commit credentials or signing keys.

Run the backend unit tests from the repository root with:

```powershell
dotnet test "Resturant Backend\Sorrel.Api.Tests\Sorrel.Api.Tests.csproj"
```

For a complete local verification run, start Docker Desktop with its Linux engine enabled, then run this from the repository root:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\verify.ps1
```

The script starts a disposable PostgreSQL 18 container on a random local port, runs the PostgreSQL-backed API and unit tests, runs frontend Vitest tests, builds the frontend, installs Chromium/Firefox/WebKit if needed, and runs browser tests against isolated schemas in desktop and mobile emulation profiles. It then builds and starts the full Compose stack with generated credentials, a temporary network, and HTTPS bound to loopback-only random ports. It checks readiness/liveness, HTTP-to-HTTPS redirection (including the mapped HTTPS port), and required security headers through Caddy. Both temporary stacks and their data volumes are removed, and pre-existing process environment values are restored, even if a check fails. It does not use or modify your development or deployment database or `.env` file. Docker Desktop must be running.

For the local Docker stack configured with `SORREL_DOMAIN=localhost`, open `https://localhost:8443/` (or `http://localhost:8080/`, which redirects there). Do not use HTTP on port 8443 or HTTPS on port 443: those are not the configured local bindings. Caddy creates a local development certificate which browsers do not trust automatically. For a trusted browser connection, copy Caddy's local root CA certificate from the web container and install it in the current user's trusted root certificate store:

```powershell
docker cp resturantprototype-web-1:/data/caddy/pki/authorities/local/root.crt .\caddy-local-root.crt
Import-Certificate -FilePath .\caddy-local-root.crt -CertStoreLocation Cert:\CurrentUser\Root
Remove-Item .\caddy-local-root.crt
```

Only trust this local CA on your development machine. Production domains should use Caddy's publicly trusted certificates and a real `SORREL_DOMAIN`.

Frontend unit/component tests can also be run independently from `FrontEnd` with `npm test`. Playwright coverage includes Chromium and WebKit desktop/mobile emulation plus a Firefox smoke test; the profiles are not a substitute for testing on physical iOS/Android devices.

The frontend captures uncaught browser errors, React rendering errors, and navigation performance metrics (LCP, CLS, and long tasks). By default these are written to the browser console and no visitor data is sent to a third party. An optional same-origin collector can be enabled at build time with `VITE_OBSERVABILITY_ENDPOINT` (for example, `/monitoring/events`); the collector must be provided by the deployment and accept JSON POSTs. Cross-origin collectors are rejected to preserve the site's Content Security Policy.

The API applies EF Core migrations on startup before seeding the menu and bootstrap admin account. To create a schema change, run these commands from the repository root, then review and commit the generated migration:

```powershell
dotnet ef migrations add AddYourChange `
  --project "Resturant Backend\Sorrel.Api\Sorrel.Api.csproj" `
  --startup-project "Resturant Backend\Sorrel.Api\Sorrel.Api.csproj"
dotnet ef database update `
  --project "Resturant Backend\Sorrel.Api\Sorrel.Api.csproj" `
  --startup-project "Resturant Backend\Sorrel.Api\Sorrel.Api.csproj"
```

Databases created by an earlier version using `EnsureCreated` are recognized when all four expected Sorrel tables are present; the initializer records the initial migration as a baseline without recreating or deleting those tables. Back up existing data before deploying schema changes. A partial legacy schema stops startup and must be reconciled manually.

The test project runs HTTP/API integration, migration compatibility, and concurrency tests against an isolated PostgreSQL schema. Set `SORREL_TEST_CONNECTION_STRING` to a PostgreSQL connection that can create and drop schemas, then run:

```powershell
$entry = dotnet user-secrets list --project "Resturant Backend\Sorrel.Api\Sorrel.Api.csproj" |
  Where-Object { $_ -like "ConnectionStrings:RestaurantDatabase = *" }
if (-not $entry) { throw "Configure the PostgreSQL connection string first." }
$env:SORREL_TEST_CONNECTION_STRING = $entry -replace "^ConnectionStrings:RestaurantDatabase = ", ""
dotnet test "Resturant Backend\Sorrel.Api.Tests\Sorrel.Api.Tests.csproj" --configuration Release
Remove-Item Env:SORREL_TEST_CONNECTION_STRING
```

The integration suite was exercised against the local PostgreSQL 18 server; it creates and drops uniquely named schemas and does not alter the application's normal database.

Browser tests run against a local Vite server and a temporary PostgreSQL-backed API:

```powershell
Set-Location "D:\My Projects\Resturant Prototype\FrontEnd"
npx playwright install chromium firefox webkit
$entry = dotnet user-secrets list --project "..\Resturant Backend\Sorrel.Api\Sorrel.Api.csproj" |
  Where-Object { $_ -like "ConnectionStrings:RestaurantDatabase = *" }
if (-not $entry) { throw "Configure the PostgreSQL connection string first." }
$env:SORREL_TEST_CONNECTION_STRING = $entry -replace "^ConnectionStrings:RestaurantDatabase = ", ""
npm run test:e2e
Remove-Item Env:SORREL_TEST_CONNECTION_STRING
```

The browser runner starts the real API against a randomly named temporary schema and drops it afterward. The configured PostgreSQL role must be allowed to create/drop schemas. Browser requests, including staff login and account creation, go to the live API rather than mocked routes.

## Query workspace in pgAdmin

1. In pgAdmin, expand **Servers → PostgreSQL 18 → Databases** and select `sorrel_restaurant`.
2. Right-click `sorrel_restaurant` and choose **Query Tool** (or use **Tools → Query Tool**).
3. In Query Tool, open `Resturant Backend\Database\pgadmin-queries.sql` from the project.
4. Select a query and click **Execute/Refresh** (lightning icon) or press **F5** to run it. The starter queries are read-only.

## API

Public endpoints:

- `GET /api/menu`
- `GET /api/reservations/availability?date=YYYY-MM-DD&guests=2`
- `POST /api/reservations`
- `POST /api/orders`

Admin endpoints require a bearer token from `POST /api/admin/auth/token`:

- `GET`, `POST`, `PUT`, and `DELETE /api/admin/menu`
- `GET`, `POST`, and `PATCH /api/admin/accounts` (Admin role only; PATCH targets `/api/admin/accounts/{id}`)
- `GET /api/admin/reservations?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `PATCH /api/admin/reservations/{id}/status`
- `GET /api/admin/orders`
- `PATCH /api/admin/orders/{id}/status`
- `GET /health/live` and `/health/ready`

Menu categories are `start`, `fire`, and `end`; dietary tags are `V`, `VG`, `GF`, and `N`. Reservation requests are capacity-checked against a 40-seat room. Pickup order totals are calculated from current menu prices on the server; no payment is collected.

## Docker deployment and operations

1. Point the restaurant domain DNS records at the server and allow inbound TCP ports 80 and 443 (UDP 443 is optional for HTTP/3).
2. Copy `.env.example` to `.env`; replace the domain, database password, JWT signing key, bootstrap admin credentials, and restaurant IANA time-zone ID. Generate secrets locally with `[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))`. Keep `.env` private; it is ignored by Git. If rotating a database password for an existing PostgreSQL volume, update the PostgreSQL role password and `.env` together before recreating the API.
3. Install Docker Engine and the Docker Compose plugin. Run `powershell -ExecutionPolicy Bypass -File scripts\start.ps1` to validate local configuration and start the stack. The API also rejects missing, short, or recognizable placeholder database and JWT secrets at startup. Caddy obtains and renews HTTPS certificates. Only the HTTPS proxy publishes host ports; PostgreSQL and the API stay on a private Docker network.
4. Check `https://<SORREL_DOMAIN>/health/ready`. `/health/live` checks the API process; `/health/ready` checks PostgreSQL and pending migrations.
5. Schedule `pwsh -File scripts/backup.ps1` daily. The script creates and verifies a custom-format dump in `backups/` and retains 14 days locally. Copy backups off-host and periodically perform a restore drill.

CI runs PostgreSQL-backed API/concurrency/migration tests, browser tests, Release builds, frontend builds, container builds, and Compose validation on pushes and pull requests. After CI passes, push a `vX.Y.Z` tag to publish API, frontend, and PostgreSQL-backup images to GHCR. Make the packages public or log the deployment host into GHCR. Set `SORREL_IMAGE_TAG` in `.env` to the release tag, take a database backup, then deploy with `docker compose pull` and `docker compose up --detach`. Review migrations before production deployment and run one API replica at a time because the application applies migrations on startup.

## Cloudflare Workers frontend demo

The frontend can be deployed from the connected GitHub repository with Cloudflare Workers Builds. Configure the project with `npm --prefix FrontEnd ci && npm --prefix FrontEnd run build` as the build command and `npx wrangler deploy --config wrangler.jsonc` as the deploy command. Pushes to `main` then build and deploy the static frontend to `https://sorrel-restaurant-demo.mercygitco.workers.dev`.

This is a frontend-only demo: the sample menu is displayed, but reservations, pickup orders, staff sign-in, and other API-backed actions are unavailable without a separately deployed API. The Worker returns an explicit `503` for API and health routes rather than returning the SPA page as a successful API response.
