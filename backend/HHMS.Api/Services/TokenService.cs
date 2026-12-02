using System.Security.Claims;
using System.Text;
using HHMS.Api.Models;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace HHMS.Api.Services
{
    /// <summary>
    /// Creates the signed login token (JWT) that the frontend sends with every request.
    /// The settings must match the ones Program.cs uses to check tokens: same key, issuer and audience.
    /// </summary>
    public class TokenService
    {
        private readonly IConfiguration _config;

        public TokenService(IConfiguration config)
        {
            _config = config;
        }

        public (string Token, DateTime ExpiresAt) Create(ClsApplicationUser user, string role, Guid? profileId, string displayName)
        {
            // 1. When the token stops working: now + ExpiryHours from appsettings.json (8).
            var expiresAt = DateTime.UtcNow.AddHours(_config.GetValue("Jwt:ExpiryHours", 8));

            // 2. What the token says about the user. Anyone holding the token can READ these,
            //    so never put secrets here (no password, salary or medical data).
            var claims = new List<Claim>
            {
                new("sub", user.Id.ToString()),   // the account id
                new("email", user.Email ?? ""),
                new("role", role),                 // read by [Authorize(Roles = "...")]
                new("name", displayName),
            };
            if (profileId is Guid id)
                claims.Add(new("profileId", id.ToString())); // the patient/doctor/... record; the admin has none

            // 3. Sign it with the secret key from User Secrets.
            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));

            var descriptor = new SecurityTokenDescriptor
            {
                Issuer = _config["Jwt:Issuer"],
                Audience = _config["Jwt:Audience"],
                Subject = new ClaimsIdentity(claims),
                Expires = expiresAt,
                SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256),
            };

            // 4. Turn it into the text "header.payload.signature".
            var token = new JsonWebTokenHandler().CreateToken(descriptor);
            return (token, expiresAt);
        }
    }
}
