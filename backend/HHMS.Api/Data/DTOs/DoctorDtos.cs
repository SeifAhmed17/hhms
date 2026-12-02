using System.ComponentModel.DataAnnotations;
using HHMS.Api.Models;

namespace HHMS.Api.DTOs
{
    public record DepartmentDto(Guid Id, string Name, decimal ConsultationFee);

    public record SaveDepartmentRequest
    {
        [Required, StringLength(100)]
        public string Name { get; init; } = "";

        [Required, Range(typeof(decimal), "0", "1000000")]
        public decimal? ConsultationFee { get; init; }
    }

    public record ScheduleDayDto
    {
        public const string TimePattern = "^([01][0-9]|2[0-3]):[0-5][0-9]$";

        [Required]
        public EnDayOfWeek? DayOfWeek { get; init; }

        [Required, RegularExpression(TimePattern, ErrorMessage = "Use the HH:mm format.")]
        public string StartTime { get; init; } = "";

        [Required, RegularExpression(TimePattern, ErrorMessage = "Use the HH:mm format.")]
        public string EndTime { get; init; } = "";
    }

    public record DoctorDto(
        Guid Id,
        string FullName,
        Guid DepartmentId,
        string DepartmentName,
        decimal ConsultationFee,
        int AppointmentDurationMinutes);

    public record SlotDto(DateTime Start, bool IsAvailable);

    public record AvailabilityDto(DateOnly Date, int SlotMinutes, List<SlotDto> Slots);

    public record AvailabilityQuery
    {
        [Required]
        public DateOnly? Date { get; init; }
    }

    public record DoctorDayQuery : IValidatableObject
    {
        public DateOnly? Date { get; init; }
        public DateOnly? From { get; init; }
        public DateOnly? To { get; init; }

        public IEnumerable<ValidationResult> Validate(ValidationContext context)
        {
            if (From is not null && To is not null && To < From)
                yield return new ValidationResult("The end date cannot be before the start date.", new[] { "to" });
        }
    }
}
