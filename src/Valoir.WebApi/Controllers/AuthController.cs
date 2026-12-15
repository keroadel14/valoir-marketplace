using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Valoir.Application.Auth.Commands;
using Valoir.Application.Auth.DTOs;

namespace Valoir.WebApi.Controllers;

[ApiController]
[Route("api/v1/auth")]
[EnableRateLimiting("auth")]
public class AuthController : ControllerBase
{
    private readonly ISender _mediator;

    public AuthController(ISender mediator) => _mediator = mediator;

    // Real client IP once UseForwardedHeaders has run; never the raw X-Forwarded-For header.
    private string? ClientIp => HttpContext.Connection.RemoteIpAddress?.ToString();

    [HttpPost("register-buyer")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> RegisterBuyer([FromBody] RegisterBuyerRequest req, CancellationToken ct)
    {
        var result = await _mediator.Send(new RegisterBuyerCommand(req, ClientIp), ct);
        return Created(string.Empty, result);
    }

    [HttpPost("register-vendor")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> RegisterVendor([FromBody] RegisterVendorRequest req, CancellationToken ct)
    {
        var result = await _mediator.Send(new RegisterVendorCommand(req, ClientIp), ct);
        return Created(string.Empty, result);
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest req, CancellationToken ct)
    {
        var result = await _mediator.Send(new LoginCommand(req, ClientIp), ct);
        return Ok(result);
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Refresh([FromBody] RefreshRequest req, CancellationToken ct)
    {
        var result = await _mediator.Send(new RefreshTokenCommand(req.RefreshToken, ClientIp), ct);
        return Ok(result);
    }

    [HttpPost("logout")]
    [AllowAnonymous]
    public async Task<IActionResult> Logout([FromBody] RefreshRequest req, CancellationToken ct)
    {
        await _mediator.Send(new LogoutCommand(req.RefreshToken, ClientIp), ct);
        return NoContent();
    }

    [HttpPost("forgot-password")]
    [AllowAnonymous]
    public async Task<ActionResult<ForgotPasswordResult>> ForgotPassword([FromBody] ForgotPasswordRequest req, CancellationToken ct)
    {
        // Same answer for every address; the reset link is e-mailed (and also returned, in Development only).
        var result = await _mediator.Send(new ForgotPasswordCommand(req.Email, ClientIp), ct);
        return Ok(result);
    }

    [HttpPost("reset-password")]
    [AllowAnonymous]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordRequest req, CancellationToken ct)
    {
        await _mediator.Send(new ResetPasswordCommand(req.Email, req.Token, req.NewPassword, ClientIp), ct);
        return NoContent();
    }

    /// <summary>Which external sign-in providers are configured (the client ids are public).</summary>
    [HttpGet("providers")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthProvidersResponse>> Providers(CancellationToken ct)
        => Ok(await _mediator.Send(new GetAuthProvidersQuery(), ct));

    [HttpPost("external/{provider}")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> ExternalLogin(string provider, [FromBody] ExternalLoginRequest req, CancellationToken ct)
    {
        var result = await _mediator.Send(new ExternalLoginCommand(provider, req.Token, ClientIp), ct);
        return Ok(result);
    }
}
