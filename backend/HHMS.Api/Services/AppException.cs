namespace HHMS.Api.Services
{
    /// <summary>
    /// A business-rule failure thrown by a service, for example "email already registered".
    /// The services know nothing about HTTP; Middleware/AppExceptionHandler.cs turns this into a ProblemDetails response.
    /// </summary>
    public class AppException : Exception
    {
        public int StatusCode { get; }
        public string Title { get; }
        public string? Detail { get; }

        /// <summary>Field errors, for example { "password": ["Passwords must have at least one digit."] }.</summary>
        public IDictionary<string, string[]>? Errors { get; }

        public IDictionary<string, object?>? Extensions { get; init; }

        public AppException(int statusCode, string title, string? detail = null, IDictionary<string, string[]>? errors = null)
            : base(detail ?? title)
        {
            StatusCode = statusCode;
            Title = title;
            Detail = detail;
            Errors = errors;
        }

        // Shortcuts for the common cases.
        public static AppException Conflict(string title, string detail) => new(409, title, detail);
        public static AppException Unauthorized(string title, string? detail = null) => new(401, title, detail);
        public static AppException NotFound(string title, string? detail = null) => new(404, title, detail);
        public static AppException Forbidden(string detail) => new(403, "Not allowed", detail);
        public static AppException Unprocessable(string title, string detail) => new(422, title, detail);
        public static AppException Invalid(string field, IEnumerable<string> messages) =>
            new(400, "One or more validation errors occurred.", null, new Dictionary<string, string[]> { [field] = messages.ToArray() });
    }
}
