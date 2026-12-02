namespace Valoir.Domain.Exceptions;

/// <summary>A business rule was broken. The API answers 400 with the message.</summary>
public class DomainException : Exception
{
    public DomainException(string message) : base(message) { }
    public DomainException(string message, Exception inner) : base(message, inner) { }
}

/// <summary>
/// The resource does not exist, or it belongs to someone else. Both answer 404 so the API never
/// confirms that another user's order, address or product exists.
/// </summary>
public class NotFoundException : DomainException
{
    public NotFoundException(string message) : base(message) { }
}

/// <summary>The caller is signed in but their role does not allow this action. The API answers 403.</summary>
public class ForbiddenException : DomainException
{
    public ForbiddenException(string message) : base(message) { }
}
