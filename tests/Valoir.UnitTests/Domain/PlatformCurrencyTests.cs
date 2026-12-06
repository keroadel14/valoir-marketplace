using FluentAssertions;
using Valoir.Application.Common;
using Xunit;

namespace Valoir.UnitTests.Domain;

public class PlatformCurrencyTests
{
    [Fact]
    public void Code_IsALowercaseThreeLetterIsoCurrency()
    {
        // Stripe expects lowercase ISO 4217 codes; one value is used for both charging and payouts.
        PlatformCurrency.Code.Should().MatchRegex("^[a-z]{3}$");
    }
}
