using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace Sorrel.Api.Services;

// Creates the short-lived staff JWT validated in Program.cs and sent by the frontend admin API helper.
public sealed class TokenService(IConfiguration configuration)
{
    public const int TokenLifetimeMinutes = 15;

    public (string Token, DateTime ExpiresAtUtc) CreateStaffToken(
        Guid accountId,
        string username,
        string role)
    {
        var expiresAtUtc = DateTime.UtcNow.AddMinutes(TokenLifetimeMinutes);
        var key = new SymmetricSecurityKey(
            Encoding.UTF8.GetBytes(configuration["Jwt:SigningKey"]!));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(
            issuer: configuration["Jwt:Issuer"],
            audience: configuration["Jwt:Audience"],
            claims:
            [
                new Claim(ClaimTypes.Name, username),
                new Claim(ClaimTypes.NameIdentifier, accountId.ToString()),
                new Claim(ClaimTypes.Role, role)
            ],
            expires: expiresAtUtc,
            signingCredentials: credentials);

        return (new JwtSecurityTokenHandler().WriteToken(token), expiresAtUtc);
    }
}
