using System.ComponentModel.DataAnnotations;
using HHMS.Api.Models;

namespace HHMS.Api.DTOs
{
    public enum EnAccountStatus
    {
        Active,
        Deactivated,
        NoAccount,
    }

    public record AdminPatientQuery : PageQuery
    {
        [StringLength(100)]
        public string? Search { get; init; }

        public EnAccountStatus? AccountStatus { get; init; }
    }

    public record AdminPatientRowDto
    {
        public Guid Id { get; init; }
        public string FullName { get; init; } = "";
        public string? Email { get; init; }
        public EnAccountStatus AccountStatus { get; init; }
        public string? NationalId { get; init; }
        public string? PassportNumber { get; init; }
        public EnGender Gender { get; init; }
        public DateOnly DateOfBirth { get; init; }
        public EnCountry Country { get; init; }
        public EnGovernorate? Governorate { get; init; }
        public List<string> PhoneNumbers { get; init; } = new();
    }

    public record PatientAccountDto
    {
        public string Email { get; init; } = "";
        public EnAccountStatus Status { get; init; }
    }

    public record AdminPatientDetailDto
    {
        public Guid Id { get; init; }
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
        public PatientAccountDto? Account { get; init; }
    }

    public record AdminUpdatePatientRequest : PersonFieldsDto
    {
        protected override bool IdentityRequired => false;

        [EmailAddress, StringLength(256)]
        public string? Email { get; init; }

        [Required]
        public byte[]? RowVersion { get; init; }
    }
}
