using HHMS.Api.Services;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Middleware
{
    /// <summary>
    /// Turns an AppException thrown anywhere in a request into the standard error JSON (ProblemDetails),
    /// with the exception's status code. Any other exception stays a 500.
    /// </summary>
    public class AppExceptionHandler : IExceptionHandler
    {
        private readonly IProblemDetailsService _problems;

        public AppExceptionHandler(IProblemDetailsService problems)
        {
            _problems = problems;
        }

        public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
        {
            if (exception is not AppException app)
                return false; // not ours: let the default handler answer with 500

            ProblemDetails problem = app.Errors is null
                ? new ProblemDetails()
                : new ValidationProblemDetails(app.Errors);
            problem.Status = app.StatusCode;
            problem.Title = app.Title;
            problem.Detail = app.Detail;
            if (app.Extensions is not null)
                foreach (var (key, value) in app.Extensions)
                    problem.Extensions[key] = value;

            context.Response.StatusCode = app.StatusCode;
            return await _problems.TryWriteAsync(new ProblemDetailsContext
            {
                HttpContext = context,
                ProblemDetails = problem,
                Exception = exception,
            });
        }
    }
}
