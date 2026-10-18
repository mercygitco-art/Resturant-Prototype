# Sorrel backend

ASP.NET Core Web API for the restaurant prototype. It uses SQL Server through Entity Framework Core and seeds the prototype menu the first time it starts against an empty database.

## Requirements

- .NET 10 SDK
- SQL Server or SQL Server LocalDB
- Node.js/npm for the React/Vite frontend

The Development connection string uses `(localdb)\MSSQLLocalDB`. Override it with `ConnectionStrings__RestaurantDatabase` when using another SQL Server instance.

## Configure and run

From PowerShell:

```powershell
cd "D:\My Projects\Resturant Prototype\backend\Sorrel.Api"
dotnet user-secrets init
dotnet user-secrets set "Jwt:SigningKey" ([Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48)))
dotnet user-secrets set "Admin:Username" "admin"
dotnet user-secrets set "Admin:Password" "replace-this-with-a-strong-password"
dotnet run
```

The API listens on `http://localhost:5080`. Run the frontend separately from the project root with `npm run dev`; its reservation, menu, and pickup-order flows use that local API URL. For deployment, set the frontend's `VITE_API_BASE_URL` build variable. Do not commit real credentials or signing keys. Set the corresponding environment variables (`Jwt__SigningKey`, `Admin__Username`, and `Admin__Password`) in deployed environments and configure the database connection and `Cors__AllowedOrigins` there as well.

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
