using System.Security.Claims;
using HHMS.Api.Models;
using HHMS.Api.Services;

namespace HHMS.Api.Controllers
{
    public static class CallerExtensions
    {
        public static EnUserType GetRole(this ClaimsPrincipal user) =>
            Enum.Parse<EnUserType>(user.FindFirstValue("role") ?? throw new InvalidOperationException("The token has no 'role' claim."));

        public static Guid RequireProfileId(this ClaimsPrincipal user) =>
            user.GetProfileId() ?? throw new AppException(StatusCodes.Status403Forbidden, "Not allowed", "This account has no profile record.");
    }
}
