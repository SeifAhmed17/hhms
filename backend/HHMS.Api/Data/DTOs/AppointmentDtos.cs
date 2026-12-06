using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using HHMS.Api.Models;

namespace HHMS.Api.DTOs
{
    public record AppointmentDoctorDto(Guid Id, string FullName, string DepartmentName);

    public record AppointmentPatientDto(Guid Id, string FullName);

    public record AppointmentSummaryDto
    {
        public Guid Id { get; init; }
        public DateTime AppointmentDateTime { get; init; }
        public EnAppointmentStatus Status { get; init; }
        public string? Complaint { get; init; }
        public bool IsPaid { get; init; }
        public AppointmentDoctorDto Doctor { get; init; } = null!;
        public AppointmentPatientDto Patient { get; init; } = null!;
        public Guid? PrescriptionId { get; init; }
        public byte[] RowVersion { get; init; } = Array.Empty<byte>();
    }

    public record AppointmentDetailDto : AppointmentSummaryDto
    {
        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? Diagnosis { get; init; }

        [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
        public string? Notes { get; init; }
    }

    public record CreateAppointmentRequest
    {
        [Required]
        public Guid? DoctorId { get; init; }

        [Required]
        public DateTimeOffset? AppointmentDateTime { get; init; }

        [StringLength(500)]
        public string? Complaint { get; init; }

        public Guid? PatientId { get; init; }
    }

    public record CancelAppointmentRequest
    {
        [StringLength(500)]
        public string? Reason { get; init; }

        [Required]
        public byte[]? RowVersion { get; init; }
    }

    public record CheckInRequest
    {
        [Required]
        public byte[]? RowVersion { get; init; }
    }

    /// <summary>The doctor's findings during or after a visit: what the patient said, the diagnosis and the notes.</summary>
    public record UpdateVisitRequest
    {
        [StringLength(500)]
        public string? Complaint { get; init; }

        [StringLength(500)]
        public string? Diagnosis { get; init; }

        [StringLength(500)]
        public string? Notes { get; init; }

        [Required]
        public byte[]? RowVersion { get; init; }
    }

    public record MyAppointmentsQuery : PageQuery
    {
        public EnAppointmentStatus? Status { get; init; }
        public bool? IsPaid { get; init; }
        public DateTimeOffset? From { get; init; }
        public DateTimeOffset? To { get; init; }
    }

    public record AppointmentSearchQuery : PageQuery
    {
        public DateOnly? Date { get; init; }
        public Guid? DoctorId { get; init; }
        public Guid? PatientId { get; init; }
        public EnAppointmentStatus? Status { get; init; }
        public bool? IsPaid { get; init; }
    }

    public record AppointmentFilter
    {
        public Guid? DoctorId { get; init; }
        public Guid? PatientId { get; init; }
        public EnAppointmentStatus? Status { get; init; }
        public bool? IsPaid { get; init; }
        public DateTime? FromUtc { get; init; }
        public DateTime? ToUtc { get; init; }
    }

    public record AppointmentEventPatient(string FullName, string? Email, string? Phone);

    public record AppointmentEvent
    {
        public string Event { get; init; } = "";
        public Guid AppointmentId { get; init; }
        public DateTime AppointmentDateTime { get; init; }
        public string DoctorName { get; init; } = "";
        public string DepartmentName { get; init; } = "";
        public AppointmentEventPatient Patient { get; init; } = null!;
        public string? Reason { get; init; }
    }
}
