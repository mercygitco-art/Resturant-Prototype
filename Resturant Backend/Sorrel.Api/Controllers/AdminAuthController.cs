using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Sorrel.Api.Contracts;
using Sorrel.Api.Services;

namespace Sorrel.Api.Controllers;

[ApiController]
[Route("api/admin/auth")]
public sealed class AdminAuthController(
    IConfiguration configuration,
    TokenService tokenService) : ControllerBase
{
    [HttpPost("token")]
    [EnableRateLimiting("admin-login")]
    public ActionResult<AdminLoginResponse> Login(AdminLoginRequest request)
    {
        var expectedUsername = configuration["Admin:Username"];
        var expectedPassword = configuration["Admin:Password"];
        if (string.IsNullOrWhiteSpace(expectedUsername) || string.IsNullOrWhiteSpace(expectedPassword))
        {
            throw new InvalidOperationException(
                "Configure Admin:Username and Admin:Password using user-secrets or environment variables.");
        }

        if (!FixedTimeEquals(request.Username, expectedUsername)
            || !FixedTimeEquals(request.Password, expectedPassword))
        {
            return Unauthorized(new ProblemDetails
            {
                Title = "Invalid username or password.",
                Status = StatusCodes.Status401Unauthorized
            });
        }

        var (token, expiresAtUtc) = tokenService.CreateAdminToken(expectedUsername);
        return Ok(new AdminLoginResponse(token, expiresAtUtc));
    }

    private static bool FixedTimeEquals(string provided, string expected)
    {
        var providedBytes = Encoding.UTF8.GetBytes(provided);
        var expectedBytes = Encoding.UTF8.GetBytes(expected);
        return providedBytes.Length == expectedBytes.Length
            && CryptographicOperations.FixedTimeEquals(providedBytes, expectedBytes);
    }
}
