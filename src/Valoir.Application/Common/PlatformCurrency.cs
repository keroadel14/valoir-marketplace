namespace Valoir.Application.Common;

/// <summary>
/// The single currency used for charging buyers AND paying out sellers.
/// There is no conversion anywhere in the order flow, so both sides must use this value:
/// the PaymentIntent (BuyerHandlers) and the Stripe transfers (StripeWebhookController).
/// Amounts in the catalog are shown with "$", so this matches what the buyer sees.
/// Changing it is a one-line change, but it must stay one value for the whole platform
/// (and the Stripe account must be able to settle it).
/// </summary>
public static class PlatformCurrency
{
    public const string Code = "usd";
}
