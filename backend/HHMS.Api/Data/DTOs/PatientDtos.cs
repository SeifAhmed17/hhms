using System.ComponentModel.DataAnnotations;
using HHMS.Api.Models;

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

    public record UpdatePatientRequest : PersonFieldsDto
    {
        [Required]
        public byte[]? RowVersion { get; init; }
    }

    public record PatientSearchQuery : PageQuery
    {
        [StringLength(100)]
        public string? Search { get; init; }
    }
}
