using FluentAssertions;
using Valoir.Domain.Entities;
using Valoir.Domain.Exceptions;
using Xunit;

namespace Valoir.UnitTests.Domain;

public class InventoryReservationTests
{
    private static InventoryReservation NewHold(DateTime? expiresAt = null) =>
        InventoryReservation.Create(Guid.NewGuid(), Guid.NewGuid(), 2, expiresAt ?? DateTime.UtcNow.AddMinutes(10));

    [Fact]
    public void NewHold_IsActive()
    {
        var hold = NewHold();
        hold.IsActive.Should().BeTrue();
        hold.IsConfirmed.Should().BeFalse();
        hold.IsReleased.Should().BeFalse();
    }

    [Fact]
    public void Confirm_IsIdempotent()
    {
        var hold = NewHold();
        hold.Confirm().Should().BeTrue();
        hold.Confirm().Should().BeFalse();
        hold.IsConfirmed.Should().BeTrue();
        hold.IsActive.Should().BeFalse();
    }

    [Fact]
    public void Release_IsIdempotent()
    {
        var hold = NewHold();
        hold.Release().Should().BeTrue();
        hold.Release().Should().BeFalse();
        hold.IsReleased.Should().BeTrue();
    }

    [Fact]
    public void Confirm_AfterRelease_Throws()
    {
        var hold = NewHold();
        hold.Release();
        var act = () => hold.Confirm();
        act.Should().Throw<ReservationAlreadyReleasedException>()
            .Which.ReservationId.Should().Be(hold.Id);
    }

    [Fact]
    public void Release_AfterConfirm_Throws()
    {
        var hold = NewHold();
        hold.Confirm();
        var act = () => hold.Release();
        act.Should().Throw<DomainException>();
    }

    [Fact]
    public void ExpiredButActiveHold_CanStillBeConfirmed()
    {
        var hold = NewHold(DateTime.UtcNow.AddMinutes(-1));
        hold.IsExpired.Should().BeTrue();
        hold.Confirm().Should().BeTrue();
        hold.IsExpired.Should().BeFalse();
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Create_RejectsNonPositiveQuantity(int quantity)
    {
        var act = () => InventoryReservation.Create(Guid.NewGuid(), Guid.NewGuid(), quantity, DateTime.UtcNow);
        act.Should().Throw<DomainException>();
    }
}
