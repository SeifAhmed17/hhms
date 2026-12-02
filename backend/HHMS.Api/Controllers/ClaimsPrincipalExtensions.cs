using System.Security.Claims;

namespace HHMS.Api.Controllers
{
    /// <summary>
    /// Read the logged-in user from the token in any controller: User.GetUserId(), User.GetProfileId().
    /// "Mine" endpoints must use these, never an id sent by the frontend.
    /// </summary>
    public static class ClaimsPrincipalExtensions
    {
        /// <summary>The account id ("sub" claim).</summary>
        public static Guid GetUserId(this ClaimsPrincipal user) =>
            Guid.Parse(user.FindFirstValue("sub") ?? throw new InvalidOperationException("The token has no 'sub' claim."));

        /// <summary>The patient, doctor, receptionist or pharmacist record; null for the admin.</summary>
        public static Guid? GetProfileId(this ClaimsPrincipal user) =>
            Guid.TryParse(user.FindFirstValue("profileId"), out var id) ? id : null;
    }
}
