using System.ComponentModel.DataAnnotations;

namespace HHMS.Api.DTOs
{
    public record DepartmentDto(Guid Id, string Name, decimal ConsultationFee);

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
