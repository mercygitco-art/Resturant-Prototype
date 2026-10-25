using Sorrel.Api.Services;
using Xunit;

namespace Sorrel.Api.Tests;

public sealed class SecretConfigurationTests
{
    [Theory]
    [InlineData("replace-with-a-long-random-database-password")]
    [InlineData("CHANGE-ME-to-a-strong-secret")]
    [InlineData("your-secret-key-with-enough-characters")]
    [InlineData("example-signing-key-that-is-long-enough")]
    [InlineData("<insert-secret-here>")]
    public void ValidateRejectsPlaceholderSecrets(string value)
    {
        var exception = Assert.Throws<InvalidOperationException>(
            () => SecretConfiguration.Require(value, "Test:Secret", 12));

        Assert.Contains("non-placeholder secret", exception.Message);
        Assert.DoesNotContain(value, exception.Message);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("short")]
    public void ValidateRejectsMissingOrShortSecrets(string? value)
    {
        Assert.Throws<InvalidOperationException>(
            () => SecretConfiguration.Require(value, "Test:Secret", 12));
    }

    [Theory]
    [InlineData("integration-secret-password")]
    [InlineData("randomly-generated-key-0123456789012345")]
    public void ValidateAcceptsNonPlaceholderSecrets(string value)
    {
        Assert.Equal(value, SecretConfiguration.Require(value, "Test:Secret", 12));
    }
}
