using System.Text;
using System.Text.RegularExpressions;

namespace Sorrel.Api.Services;

// Shared startup guard for secrets supplied through appsettings, user-secrets, or deployment environment variables.
public static partial class SecretConfiguration
{
    [GeneratedRegex(
        @"replace[-_ ]?with|change[-_ ]?me|your[-_ ]|placeholder|example|<[^>]+>|^todo(?:[-_ ]|$)",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex PlaceholderPattern();

    public static string Require(string? value, string settingName, int minimumBytes)
    {
        if (string.IsNullOrWhiteSpace(value)
            || Encoding.UTF8.GetByteCount(value) < minimumBytes
            || PlaceholderPattern().IsMatch(value))
        {
            throw new InvalidOperationException(
                $"{settingName} must be a non-placeholder secret containing at least {minimumBytes} bytes.");
        }

        return value;
    }
}
