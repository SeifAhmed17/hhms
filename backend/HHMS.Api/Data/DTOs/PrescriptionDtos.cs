using System.ComponentModel.DataAnnotations;
using HHMS.Api.Models;

namespace HHMS.Api.DTOs
{
    public record PrescriptionPersonSummaryDto(Guid Id, string FullName);

    public record PrescriptionItemDto(
        Guid Id,
        Guid MedicineId,
        string MedicineName,
        string Dosage,
        int Quantity,
        decimal UnitPrice,
        int? StockQuantity,
        bool? IsExpired);

    public record PrescriptionDto(
        Guid Id,
        Guid AppointmentId,
        DateTime CreatedAt,
        EnPrescriptionStatus Status,
        string? AdditionalNotes,
        PrescriptionPersonSummaryDto Doctor,
        PrescriptionPersonSummaryDto Patient,
        IReadOnlyList<PrescriptionItemDto> Items,
        DateTime? DispensedAt,
        PrescriptionPersonSummaryDto? DispensedBy,
        string RowVersion);

    public record PrescriptionItemRequest
    {
        [Required]
        public Guid MedicineId { get; init; }

        [Required, StringLength(200, MinimumLength = 1)]
        public string Dosage { get; init; } = "";

        [Range(1, int.MaxValue, ErrorMessage = "Quantity must be greater than 0.")]
        public int Quantity { get; init; }
    }

    public record CreatePrescriptionRequest
    {
        [StringLength(500)]
        public string? AdditionalNotes { get; init; }

        [Required, MinLength(1, ErrorMessage = "At least one medicine item is required.")]
        public List<PrescriptionItemRequest> Items { get; init; } = new();
    }

    public record UpdatePrescriptionRequest : CreatePrescriptionRequest
    {
        [Required]
        public string RowVersion { get; init; } = "";
    }

    public record DispensePrescriptionRequest
    {
        [Required]
        public string RowVersion { get; init; } = "";
    }

    public record LowStockMedicineAlertDto(
        Guid MedicineId,
        string Name,
        int Quantity,
        int LowStockThreshold);

    public record DispensePrescriptionResponse(
        PrescriptionDto Prescription,
        IReadOnlyList<LowStockMedicineAlertDto> LowStockMedicines);
}
