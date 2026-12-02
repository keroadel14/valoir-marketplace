using FluentValidation;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Valoir.Domain.Exceptions;

namespace Valoir.WebApi.Infrastructure;

/// <summary>
/// Turns exceptions into RFC 7807 problem responses with a status the client can act on.
/// Expected failures (broken rules, missing or foreign resources, validation) carry their
/// message in <c>detail</c>; anything else is a 500 whose details stay in the server log.
/// </summary>
public sealed class ApiExceptionHandler : IExceptionHandler
{
    private readonly IProblemDetailsService _problems;
    private readonly ILogger<ApiExceptionHandler> _logger;

    public ApiExceptionHandler(IProblemDetailsService problems, ILogger<ApiExceptionHandler> logger)
    {
        _problems = problems;
        _logger = logger;
    }

    public async ValueTask<bool> TryHandleAsync(HttpContext http, Exception exception, CancellationToken ct)
    {
        var problem = exception switch
        {
            ValidationException v => Validation(v),
            NotFoundException e => Problem(StatusCodes.Status404NotFound, "Not found", e.Message),
            ForbiddenException e => Problem(StatusCodes.Status403Forbidden, "Forbidden", e.Message),
            UnauthorizedAccessException e => Problem(StatusCodes.Status401Unauthorized, "Unauthorized", e.Message),
            DomainException e => Problem(StatusCodes.Status400BadRequest, "Request could not be completed", e.Message),
            _ => null
        };

        if (problem is null)
        {
            _logger.LogError(exception, "Unhandled exception on {Method} {Path}", http.Request.Method, http.Request.Path);
            problem = Problem(StatusCodes.Status500InternalServerError, "Server error",
                "Something went wrong on our side. Please try again.");
        }

        http.Response.StatusCode = problem.Status!.Value;
        return await _problems.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = http,
            ProblemDetails = problem,
            Exception = exception
        });
    }

    private static ProblemDetails Problem(int status, string title, string detail) =>
        new() { Status = status, Title = title, Detail = detail };

    private static ProblemDetails Validation(ValidationException v)
    {
        var errors = v.Errors
            .GroupBy(e => e.PropertyName.Replace("Request.", ""))
            .ToDictionary(g => g.Key, g => g.Select(e => e.ErrorMessage).Distinct().ToArray());

        return new ValidationProblemDetails(errors)
        {
            Status = StatusCodes.Status400BadRequest,
            Title = "Please check the highlighted fields",
            Detail = string.Join(" ", errors.Values.SelectMany(m => m))
        };
    }
}
