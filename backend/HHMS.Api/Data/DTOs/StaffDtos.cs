using System.ComponentModel.DataAnnotations;
using HHMS.Api.Models;

namespace HHMS.Api.DTOs
{
    /// <summary>One row of the admin's staff list (ADM-02). Id is the doctor, receptionist or pharmacist record.</summary>
    public record StaffRowDto
    {
        public Guid Id { get; init; }
        public EnUserType Role { get; init; }
        public string FullName { get; init; } = "";
        public string Email { get; init; } = "";
        public string? DepartmentName { get; init; } // doctors only
        public List<string> PhoneNumbers { get; init; } = new();
        public decimal Salary { get; init; }
        public bool IsActive { get; init; }
    }

    /// <summary>The full record of a staff member (ADM-03): the person's details plus the job details.</summary>
    public record StaffDetailDto
    {
        public Guid Id { get; init; }
        public EnUserType Role { get; init; }
        public string Email { get; init; } = "";
        public string FirstName { get; init; } = "";
        public string LastName { get; init; } = "";
        public string? NationalId { get; init; }
        public string? PassportNumber { get; init; }
        public EnGender Gender { get; init; }
        public DateOnly DateOfBirth { get; init; }
        public EnCountry Country { get; init; }
        public EnGovernorate? Governorate { get; init; }
        public List<string> PhoneNumbers { get; init; } = new();
        public decimal Salary { get; init; }
        public Guid? DepartmentId { get; init; }              // doctors only
        public int? AppointmentDurationMinutes { get; init; } // doctors only
        public bool IsActive { get; init; }
    }

    /// <summary>GET /api/v1/admin/staff: filter by role and department, search by name or email.</summary>
    public record StaffQuery : PageQuery
    {
        public EnUserType? Role { get; init; }
        public Guid? DepartmentId { get; init; }

        [StringLength(100)]
        public string? Search { get; init; }
    }

    /// <summary>
    /// PUT /api/v1/admin/staff/{id} (ADM-04): the person's details, email and salary.
    /// A doctor also needs a department and an appointment length; the service checks that, because it depends on the role.
    /// </summary>
    public record UpdateStaffRequest : PersonFieldsDto
    {
        [Required, EmailAddress, StringLength(256)]
        public string Email { get; init; } = "";

        [Required, Range(0, 1_000_000)]
        public decimal? Salary { get; init; }

        public Guid? DepartmentId { get; init; }

        [Range(5, 240)]
        public int? AppointmentDurationMinutes { get; init; }
    }

    /// <summary>POST /api/v1/admin/staff (ADM-01): the edit form plus the role and the first password.</summary>
    public record CreateStaffRequest : UpdateStaffRequest
    {
        [Required]
        public EnUserType? Role { get; init; } // Doctor, Receptionist or Pharmacist

        // The strength rule (8+ characters, upper, lower, digit) is checked by Identity, see Program.cs.
        [Required]
        public string Password { get; init; } = "";
    }

    /// <summary>POST /api/v1/admin/staff/{id}/reset-password (ADM-06).</summary>
    public record ResetStaffPasswordRequest
    {
        [Required]
        public string NewPassword { get; init; } = "";
    }
}
