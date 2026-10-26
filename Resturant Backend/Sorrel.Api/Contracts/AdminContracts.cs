using System.ComponentModel.DataAnnotations;

namespace Sorrel.Api.Contracts;

// JSON shapes for staff login, account management, and the JWT identity returned to the frontend.
public sealed class AdminLoginRequest
{
    [Required, StringLength(100)]
    public string Username { get; init; } = "";

    [Required, StringLength(128)]
    public string Password { get; init; } = "";
}

public sealed record AdminLoginResponse(
    string AccessToken,
    DateTime ExpiresAtUtc,
    Guid AccountId,
    string Username,
    string Role);

public sealed class StaffAccountCreateRequest
{
    [Required, StringLength(100, MinimumLength = 3)]
    public string Username { get; init; } = "";

    [Required, StringLength(128, MinimumLength = 12)]
    public string Password { get; init; } = "";

    [Required]
    public string Role { get; init; } = "Staff";
}

public sealed class StaffAccountUpdateRequest
{
    [Required]
    public string Role { get; init; } = "Staff";

    public bool IsActive { get; init; } = true;

    [StringLength(128, MinimumLength = 12)]
    public string? NewPassword { get; init; }
}

public sealed record StaffAccountResponse(
    Guid Id,
    string Username,
    string Role,
    bool IsActive,
    DateTime CreatedAtUtc);
