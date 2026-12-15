using FluentAssertions;
using Valoir.Application.Buyer;
using Xunit;

namespace Valoir.UnitTests.Domain;

public class LoyaltyRulesTests
{
    [Theory]
    [InlineData(0, 0, "Bronze")]
    [InlineData(9.99, 0, "Bronze")]
    [InlineData(10, 1, "Bronze")]
    [InlineData(499.99, 49, "Bronze")]
    [InlineData(500, 50, "Silver")]
    [InlineData(1999, 199, "Silver")]
    [InlineData(2000, 200, "Gold")]
    [InlineData(12345, 1234, "Gold")]
    public void PointsAndTier_FollowTheSpend(double spent, int points, string tier)
    {
        var dto = LoyaltyRules.For((decimal)spent);
        dto.Points.Should().Be(points);
        dto.Tier.Should().Be(tier);
    }

    [Fact]
    public void NextTier_IsReportedUntilGold()
    {
        LoyaltyRules.For(100m).NextTier.Should().Be("Silver");
        LoyaltyRules.For(100m).NextTierAt.Should().Be(500m);
        LoyaltyRules.For(700m).NextTier.Should().Be("Gold");
        LoyaltyRules.For(2500m).NextTier.Should().BeNull();
    }
}
