using System.ComponentModel.DataAnnotations;

namespace HHMS.Api.DTOs
{
    /// <summary>POST /api/v1/auth/register: a patient creates their own account.</summary>
    public record RegisterRequest : PersonFieldsDto
    {
        [Required, EmailAddress, StringLength(256)]
        public string Email { get; init; } = "";

        // The strength rule (8+ characters, upper, lower, digit) is checked by Identity, see Program.cs.
        [Required]
        public string Password { get; init; } = "";
    }

    /// <summary>POST /api/v1/auth/login</summary>
    public record LoginRequest
    {
        [Required, EmailAddress]
        public string Email { get; init; } = "";

        [Required]
        public string Password { get; init; } = "";
    }

    /// <summary>POST /api/v1/auth/change-password (patients only).</summary>
    public record ChangePasswordRequest
    {
        [Required]
        public string CurrentPassword { get; init; } = "";

        [Required]
        public string NewPassword { get; init; } = "";
    }

    /// <summary>
    /// Who is logged in. Returned by login and by GET /api/v1/auth/me.
    /// ProfileId is the patient, doctor, receptionist or pharmacist record; the admin has none.
    /// </summary>
    public record AuthUserDto(Guid Id, string Email, string Role, string DisplayName, Guid? ProfileId);

    /// <summary>The answer to a successful login.</summary>
    public record LoginResponse(string Token, DateTime ExpiresAt, AuthUserDto User);
}
