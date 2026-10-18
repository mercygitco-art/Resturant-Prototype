using System.ComponentModel.DataAnnotations;

namespace Sorrel.Api.Contracts;

public sealed class AdminLoginRequest
{
    [Required]
    public string Username { get; init; } = "";

    [Required]
    public string Password { get; init; } = "";
}

public sealed record AdminLoginResponse(string AccessToken, DateTime ExpiresAtUtc);
