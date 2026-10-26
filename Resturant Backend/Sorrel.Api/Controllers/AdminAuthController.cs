using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Contracts;
using Sorrel.Api.Data;
using Sorrel.Api.Models;
using Sorrel.Api.Services;

namespace Sorrel.Api.Controllers;

// Exchanges staff credentials for a short-lived JWT consumed by the authenticated admin endpoints.
[ApiController]
[Route("api/admin/auth")]
public sealed class AdminAuthController(
    RestaurantDbContext db,
    TokenService tokenService) : ControllerBase
{
    private static readonly PasswordHasher<StaffAccount> PasswordHasher = new();

    [HttpPost("token")]
    [EnableRateLimiting("admin-login")]
    public async Task<ActionResult<AdminLoginResponse>> Login(
        AdminLoginRequest request,
        CancellationToken cancellationToken)
    {
        // Apply lockout and password-hash verification before issuing a role-bearing token.
        var normalizedUsername = request.Username.Trim().ToUpperInvariant();
        var account = await db.StaffAccounts.SingleOrDefaultAsync(
            candidate => candidate.NormalizedUsername == normalizedUsername,
            cancellationToken);
        if (account is null || !account.IsActive
            || account.LockoutEndUtc > DateTime.UtcNow)
        {
            return InvalidCredentials();
        }

        var verification = PasswordHasher.VerifyHashedPassword(
            account, account.PasswordHash, request.Password);
        if (verification == PasswordVerificationResult.Failed)
        {
            account.FailedLoginAttempts++;
            if (account.FailedLoginAttempts >= 5)
            {
                account.FailedLoginAttempts = 0;
                account.LockoutEndUtc = DateTime.UtcNow.AddMinutes(15);
            }

            await db.SaveChangesAsync(cancellationToken);
            return InvalidCredentials();
        }

        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
        {
            account.PasswordHash = PasswordHasher.HashPassword(account, request.Password);
        }

        account.FailedLoginAttempts = 0;
        account.LockoutEndUtc = null;
        await db.SaveChangesAsync(cancellationToken);

        var (token, expiresAtUtc) = tokenService.CreateStaffToken(
            account.Id, account.Username, account.Role);
        return Ok(new AdminLoginResponse(
            token, expiresAtUtc, account.Id, account.Username, account.Role));
    }

    private UnauthorizedObjectResult InvalidCredentials() => Unauthorized(new ProblemDetails
    {
        Title = "Invalid username or password.",
        Status = StatusCodes.Status401Unauthorized
    });
}
