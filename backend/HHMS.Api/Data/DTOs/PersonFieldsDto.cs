using System.ComponentModel.DataAnnotations;
using HHMS.Api.Models;
using HHMS.Api.Services;

namespace HHMS.Api.DTOs
{
    /// <summary>
    /// The personal details that every form about a person sends: sign-up, walk-in registration,
    /// the patient's profile and the admin's staff form ("Person fields" in the API specification).
    /// </summary>
    public record PersonFieldsDto : IValidatableObject
    {
        [Required, StringLength(50)]
        public string FirstName { get; init; } = "";

        [Required, StringLength(50)]
        public string LastName { get; init; } = "";

        [RegularExpression(@"^\s*\d{14}\s*$", ErrorMessage = "A national ID has exactly 14 digits.")]
        public string? NationalId { get; init; }

        [StringLength(20)]
        public string? PassportNumber { get; init; }

        // Nullable + [Required]: a missing value fails validation instead of silently becoming the first enum value.
        [Required]
        public EnGender? Gender { get; init; }

        [Required]
        public DateOnly? DateOfBirth { get; init; }

        [Required]
        public EnCountry? Country { get; init; }

        public EnGovernorate? Governorate { get; init; }

        [Required, MinLength(1, ErrorMessage = "Enter at least one phone number.")]
        public List<string> PhoneNumbers { get; init; } = new();

        // Rules that involve more than one field.
        // Sign-up and staff need an ID. A patient registered at reception may have none (a child, a one-time visit).
        protected virtual bool IdentityRequired => true;

        public IEnumerable<ValidationResult> Validate(ValidationContext context)
        {
            if (IdentityRequired && string.IsNullOrWhiteSpace(NationalId) && string.IsNullOrWhiteSpace(PassportNumber))
                yield return new ValidationResult("Enter a national ID or a passport number.", new[] { "nationalId", "passportNumber" });

            if (DateOfBirth > DateOnly.FromDateTime(DateTime.UtcNow))
                yield return new ValidationResult("The date of birth cannot be in the future.", new[] { "dateOfBirth" });

            if (PhoneNumbers.Any(string.IsNullOrWhiteSpace))
                yield return new ValidationResult("A phone number cannot be empty.", new[] { "phoneNumbers" });
            else if (!PhoneNumbers.All(PhoneFormatter.IsValid))
                yield return new ValidationResult(PhoneFormatter.InvalidMessage, new[] { "phoneNumbers" });
        }
    }
}
