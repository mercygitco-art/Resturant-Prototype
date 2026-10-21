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

The Development connection string points to `localhost:5432`, database `sorrel_restaurant`, and role `sorrel_app`. Store the role password outside source control with .NET user secrets, or supply the full connection string with `ConnectionStrings__RestaurantDatabase`.

## Configure and run

From PowerShell in `Resturant Backend\Sorrel.Api`:

```powershell
cd "D:\My Projects\Resturant Prototype\Resturant Backend\Sorrel.Api"
dotnet user-secrets init
dotnet user-secrets set "Jwt:SigningKey" ([Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48)))
dotnet user-secrets set "Admin:Username" "admin"
dotnet user-secrets set "Admin:Password" "replace-this-with-a-strong-password"
dotnet user-secrets set "ConnectionStrings:RestaurantDatabase" "Host=localhost;Port=5432;Database=sorrel_restaurant;Username=sorrel_app;Password=replace-with-the-role-password"
dotnet run
```

The API listens on `http://localhost:5080`. Run the frontend separately from the project root with `npm run dev`; its reservation, menu, and pickup-order flows use that local API URL. For deployment, set the frontend's `VITE_API_BASE_URL` build variable. Do not commit real credentials or signing keys. Set the corresponding environment variables (`Jwt__SigningKey`, `Admin__Username`, and `Admin__Password`) in deployed environments and configure the database connection and `Cors__AllowedOrigins` there as well.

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
- `GET /api/admin/reservations?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `PATCH /api/admin/reservations/{id}/status`
- `GET /api/admin/orders`
- `PATCH /api/admin/orders/{id}/status`

Menu categories are `start`, `fire`, and `end`; dietary tags are `V`, `VG`, `GF`, and `N`. Reservation requests are capacity-checked against a 40-seat room. Pickup order totals are calculated from current menu prices on the server; no payment is collected.

The API creates the initial database schema on startup for local prototyping. Before production, replace `EnsureCreated` with reviewed EF Core migrations and configure HTTPS, production credentials, allowed origins, backups, and operational monitoring.
