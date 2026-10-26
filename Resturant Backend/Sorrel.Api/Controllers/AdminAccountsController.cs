using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Sorrel.Api.Contracts;
using Sorrel.Api.Data;
using Sorrel.Api.Models;

namespace Sorrel.Api.Controllers;

// Admin-only staff lifecycle API; hashes credentials before persistence and never returns password hashes.
[ApiController]
[Authorize(Roles = "Admin")]
[Route("api/admin/accounts")]
public sealed class AdminAccountsController(RestaurantDbContext db) : ControllerBase
{
    private static readonly PasswordHasher<StaffAccount> PasswordHasher = new();
    private static readonly string[] Roles = ["Admin", "Staff"];

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<StaffAccountResponse>>> GetAll(
        CancellationToken cancellationToken)
    {
        var accounts = await db.StaffAccounts
            .AsNoTracking()
            .OrderBy(account => account.Username)
            .ToListAsync(cancellationToken);
        return Ok(accounts.Select(ToResponse).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<StaffAccountResponse>> Create(
        StaffAccountCreateRequest request,
        CancellationToken cancellationToken)
    {
        // Account creation is restricted to known roles and unique normalized usernames.
        var username = request.Username.Trim();
        if (!Roles.Contains(request.Role, StringComparer.Ordinal))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Role must be Admin or Staff.",
                Status = StatusCodes.Status400BadRequest
            });
        }

        var normalizedUsername = username.ToUpperInvariant();
        if (await db.StaffAccounts.AnyAsync(
                account => account.NormalizedUsername == normalizedUsername,
                cancellationToken))
        {
            return Conflict(new ProblemDetails
            {
                Title = "That username is already in use.",
                Status = StatusCodes.Status409Conflict
            });
        }

        var account = new StaffAccount
        {
            Username = username,
            NormalizedUsername = normalizedUsername,
            Role = request.Role
        };
        account.PasswordHash = PasswordHasher.HashPassword(account, request.Password);
        db.StaffAccounts.Add(account);
        await db.SaveChangesAsync(cancellationToken);
        return CreatedAtAction(nameof(GetAll), ToResponse(account));
    }

    [HttpPatch("{id:guid}")]
    public async Task<ActionResult<StaffAccountResponse>> Update(
        Guid id,
        StaffAccountUpdateRequest request,
        CancellationToken cancellationToken)
    {
        // Protect the last active administrator and invalidate the account's existing role-bound tokens.
        if (!Roles.Contains(request.Role, StringComparer.Ordinal))
        {
            return BadRequest(new ProblemDetails
            {
                Title = "Role must be Admin or Staff.",
                Status = StatusCodes.Status400BadRequest
            });
        }

        var account = await db.StaffAccounts.FindAsync([id], cancellationToken);
        if (account is null)
        {
            return NotFound();
        }

        var currentAccountId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (currentAccountId == account.Id.ToString()
            && (request.Role != "Admin" || !request.IsActive))
        {
            return Conflict(new ProblemDetails
            {
                Title = "You cannot disable or demote your own active admin account.",
                Status = StatusCodes.Status409Conflict
            });
        }

        var becomesActiveAdmin = account.Role == "Admin" && account.IsActive
            && (!request.IsActive || request.Role != "Admin");
        if (becomesActiveAdmin && await db.StaffAccounts.CountAsync(
                candidate => candidate.Role == "Admin"
                    && candidate.IsActive
                    && candidate.Id != account.Id,
                cancellationToken) == 0)
        {
            return Conflict(new ProblemDetails
            {
                Title = "At least one active admin account must remain.",
                Status = StatusCodes.Status409Conflict
            });
        }

        account.Role = request.Role;
        account.IsActive = request.IsActive;
        if (!string.IsNullOrEmpty(request.NewPassword))
        {
            account.PasswordHash = PasswordHasher.HashPassword(account, request.NewPassword);
            account.FailedLoginAttempts = 0;
            account.LockoutEndUtc = null;
        }

        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToResponse(account));
    }

    private static StaffAccountResponse ToResponse(StaffAccount account) => new(
        account.Id,
        account.Username,
        account.Role,
        account.IsActive,
        account.CreatedAtUtc);
}
