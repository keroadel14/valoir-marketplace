using FluentValidation;
using MediatR;
using Valoir.Application.Auth.DTOs;

namespace Valoir.Application.Auth.Commands;

public record RegisterBuyerCommand(RegisterBuyerRequest Request, string? IpAddress) : IRequest<AuthResponse>;
public record RegisterVendorCommand(RegisterVendorRequest Request, string? IpAddress) : IRequest<AuthResponse>;
public record LoginCommand(LoginRequest Request, string? IpAddress) : IRequest<AuthResponse>;
public record RefreshTokenCommand(string RefreshToken, string? IpAddress) : IRequest<AuthResponse>;
public record LogoutCommand(string RefreshToken, string? IpAddress) : IRequest;

public class RegisterBuyerCommandValidator : AbstractValidator<RegisterBuyerCommand>
{
    public RegisterBuyerCommandValidator()
    {
        RuleFor(x => x.Request.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Request.Password).MinimumLength(12);
        RuleFor(x => x.Request.FullName).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Request.AcceptTerms).Equal(true).WithMessage("Terms of Service must be accepted.");
        RuleFor(x => x.Request.AcceptPrivacyPolicy).Equal(true).WithMessage("Privacy Policy must be accepted.");
    }
}

public class RegisterVendorCommandValidator : AbstractValidator<RegisterVendorCommand>
{
    public RegisterVendorCommandValidator()
    {
        RuleFor(x => x.Request.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Request.Password).MinimumLength(12);
        RuleFor(x => x.Request.FullName).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Request.StoreName).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Request.Slug).NotEmpty().MaximumLength(120)
            .Matches("^[a-z0-9]+(?:-[a-z0-9]+)*$").WithMessage("Slug must be lowercase alphanumeric with hyphens.");
        RuleFor(x => x.Request.AcceptTerms).Equal(true);
        RuleFor(x => x.Request.AcceptPrivacyPolicy).Equal(true);
        RuleFor(x => x.Request.AcceptVendorAgreement).Equal(true)
            .WithMessage("Vendor Commercial Agreement must be accepted.");
    }
}

public class LoginCommandValidator : AbstractValidator<LoginCommand>
{
    public LoginCommandValidator()
    {
        RuleFor(x => x.Request.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Request.Password).NotEmpty();
    }
}

public class RefreshTokenCommandValidator : AbstractValidator<RefreshTokenCommand>
{
    public RefreshTokenCommandValidator()
    {
        RuleFor(x => x.RefreshToken).NotEmpty();
    }
}

public record ForgotPasswordCommand(string Email, string? IpAddress) : IRequest<ForgotPasswordResult>;
public record ResetPasswordCommand(string Email, string Token, string NewPassword, string? IpAddress) : IRequest;
public record ExternalLoginCommand(string Provider, string Token, string? IpAddress) : IRequest<AuthResponse>;
public record GetAuthProvidersQuery : IRequest<AuthProvidersResponse>;

public class ForgotPasswordCommandValidator : AbstractValidator<ForgotPasswordCommand>
{
    public ForgotPasswordCommandValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
    }
}

public class ResetPasswordCommandValidator : AbstractValidator<ResetPasswordCommand>
{
    public ResetPasswordCommandValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress();
        RuleFor(x => x.Token).NotEmpty();
        RuleFor(x => x.NewPassword).MinimumLength(12);
    }
}

public class ExternalLoginCommandValidator : AbstractValidator<ExternalLoginCommand>
{
    public ExternalLoginCommandValidator()
    {
        RuleFor(x => x.Provider).NotEmpty();
        RuleFor(x => x.Token).NotEmpty();
    }
}

