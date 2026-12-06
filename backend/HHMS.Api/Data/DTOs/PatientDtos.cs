using System.ComponentModel.DataAnnotations;
using HHMS.Api.Models;
using HHMS.Api.Services;

namespace HHMS.Api.DTOs
{
    public record ContactPatientDto
    {
        public Guid Id { get; init; }
        public string FullName { get; init; } = "";
        public string FirstName { get; init; } = "";
        public string LastName { get; init; } = "";
        public string? NationalId { get; init; }
        public string? PassportNumber { get; init; }
        public EnGender Gender { get; init; }
        public DateOnly DateOfBirth { get; init; }
        public EnCountry Country { get; init; }
        public EnGovernorate? Governorate { get; init; }
        public List<string> PhoneNumbers { get; init; } = new();
        public byte[] RowVersion { get; init; } = Array.Empty<byte>();
    }

    /// <summary>A walk-in registration at reception. The ID is optional.</summary>
    public record WalkInRequest : PersonFieldsDto
    {
        protected override bool IdentityRequired => false;
    }

    public record UpdatePatientRequest : PersonFieldsDto
    {
        protected override bool IdentityRequired => false;

        [Required]
        public byte[]? RowVersion { get; init; }
    }

    public record PatientSearchQuery : PageQuery
    {
        [StringLength(100)]
        public string? Search { get; init; }
    }

    /// <summary>The patient's own profile: contact details plus the login email, but no medical data.</summary>
    public record PatientProfileDto
    {
        public Guid Id { get; init; }
        public string? Email { get; init; }
        public string FirstName { get; init; } = "";
        public string LastName { get; init; } = "";
        public string? NationalId { get; init; }
        public string? PassportNumber { get; init; }
        public EnGender Gender { get; init; }
        public DateOnly DateOfBirth { get; init; }
        public EnCountry Country { get; init; }
        public EnGovernorate? Governorate { get; init; }
        public List<string> PhoneNumbers { get; init; } = new();
        public byte[] RowVersion { get; init; } = Array.Empty<byte>();
    }

    /// <summary>
    /// The fields a patient may change on their own profile.
    /// Identity documents are not here on purpose: only reception can change them.
    /// </summary>
    public record UpdateMyProfileRequest : IValidatableObject
    {
        [Required, StringLength(50)]
        public string FirstName { get; init; } = "";

        [Required, StringLength(50)]
        public string LastName { get; init; } = "";

        [Required]
        public EnGender? Gender { get; init; }

        [Required]
        public DateOnly? DateOfBirth { get; init; }

        [Required]
        public EnCountry? Country { get; init; }

        public EnGovernorate? Governorate { get; init; }

        [Required, MinLength(1, ErrorMessage = "Enter at least one phone number.")]
        public List<string> PhoneNumbers { get; init; } = new();

        [Required]
        public byte[]? RowVersion { get; init; }

        // Rules that involve more than one field.
        public IEnumerable<ValidationResult> Validate(ValidationContext context)
        {
            if (DateOfBirth > DateOnly.FromDateTime(DateTime.UtcNow))
                yield return new ValidationResult("The date of birth cannot be in the future.", new[] { "dateOfBirth" });

            if (PhoneNumbers.Any(string.IsNullOrWhiteSpace))
                yield return new ValidationResult("A phone number cannot be empty.", new[] { "phoneNumbers" });
            else if (!PhoneNumbers.All(PhoneFormatter.IsValid))
                yield return new ValidationResult(PhoneFormatter.InvalidMessage, new[] { "phoneNumbers" });
        }
    }

    public record MedicalHistoryPatientDto(Guid Id, string FullName, DateOnly DateOfBirth, EnGender Gender);

    /// <summary>The medical background a doctor keeps about a patient, filled in over time.</summary>
    public record MedicalBackgroundDto
    {
        public EnBloodType? BloodType { get; init; }
        public string? ChronicDiseases { get; init; }
        public string? Allergies { get; init; }
        public string? PastSurgeries { get; init; }
        public string? FamilyHistory { get; init; }
        public byte[] RowVersion { get; init; } = Array.Empty<byte>();
    }

    /// <summary>One past or current visit as it appears in a patient's medical history.</summary>
    public record VisitDto
    {
        public Guid AppointmentId { get; init; } // the visit is the appointment: PUT /appointments/{appointmentId}/visit
        public DateTime AppointmentDateTime { get; init; }
        public EnAppointmentStatus Status { get; init; }
        public string? Complaint { get; init; }
        public string? Diagnosis { get; init; }
        public string? Notes { get; init; }
        public string DoctorName { get; init; } = "";
        public Guid? PrescriptionId { get; init; }
        public byte[] RowVersion { get; init; } = Array.Empty<byte>(); // sent back when the doctor saves this visit
    }

    public record MedicalHistoryDto
    {
        public MedicalHistoryPatientDto Patient { get; init; } = null!;
        public MedicalBackgroundDto Background { get; init; } = null!;
        public List<VisitDto> Visits { get; init; } = new();
    }

    public record UpdateBackgroundRequest
    {
        public EnBloodType? BloodType { get; init; }

        [StringLength(500)]
        public string? ChronicDiseases { get; init; }

        [StringLength(500)]
        public string? Allergies { get; init; }

        [StringLength(500)]
        public string? PastSurgeries { get; init; }

        [StringLength(500)]
        public string? FamilyHistory { get; init; }

        [Required]
        public byte[]? RowVersion { get; init; }
    }
}
