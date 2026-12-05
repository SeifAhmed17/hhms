using System.ComponentModel.DataAnnotations;

namespace HHMS.Api.DTOs
{
    public record MedicineDto(
        Guid Id,
        string Name,
        decimal Price,
        DateOnly ExpiryDate,
        int Quantity,
        int LowStockThreshold,
        bool IsLowStock,
        bool IsExpired,
        string RowVersion);

    public record CreateMedicineRequest
    {
        [Required, StringLength(100, MinimumLength = 1)]
        public string Name { get; init; } = "";

        [Range(0, double.MaxValue)]
        public decimal Price { get; init; }

        // Nullable + [Required]: a missing date fails validation instead of silently becoming 0001-01-01.
        [Required]
        public DateOnly? ExpiryDate { get; init; }

        [Range(0, int.MaxValue)]
        public int Quantity { get; init; }

        [Range(0, int.MaxValue)]
        public int LowStockThreshold { get; init; }
    }

    public record UpdateMedicineRequest : CreateMedicineRequest
    {
        [Required]
        public string RowVersion { get; init; } = "";
    }
}
