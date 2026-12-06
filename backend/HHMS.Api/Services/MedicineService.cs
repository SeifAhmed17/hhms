using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Services
{
    public class MedicineService
    {
        private readonly IUnitOfWork _uow;

        public MedicineService(IUnitOfWork uow)
        {
            _uow = uow;
        }

        public async Task<PagedResult<MedicineDto>> SearchAsync(
            string? search,
            bool inStockOnly,
            bool lowStockOnly,
            int page,
            int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);
            var (items, totalCount) = await _uow.Medicines.SearchAsync(
                search,
                inStockOnly,
                lowStockOnly,
                page,
                pageSize);

            var dtos = items.Select(ToDto).ToList();
            return new PagedResult<MedicineDto>(dtos, page, pageSize, totalCount);
        }

        public async Task<MedicineDto> CreateAsync(CreateMedicineRequest req)
        {
            var trimmedName = req.Name.Trim();
            if (string.IsNullOrEmpty(trimmedName))
                throw AppException.Invalid("name", ["Medicine name is required."]);

            if (await _uow.Medicines.ExistsByNameAsync(trimmedName))
                throw AppException.Conflict("Duplicate medicine", $"A medicine named '{trimmedName}' already exists.");

            var medicine = new ClsMedicine
            {
                Name = trimmedName,
                Price = req.Price,
                Quantity = req.Quantity,
                LowStockThreshold = req.LowStockThreshold
            };

            await _uow.Medicines.AddAsync(medicine);
            await _uow.SaveChangesAsync();

            return ToDto(medicine);
        }

        public async Task<MedicineDto> UpdateAsync(Guid id, UpdateMedicineRequest req)
        {
            var medicine = await _uow.Medicines.GetByIdAsync(id)
                ?? throw AppException.NotFound("Medicine not found", $"Medicine '{id}' was not found.");

            if (!RowVersionMatches(medicine.RowVersion, req.RowVersion))
                throw AppException.Conflict("Stale record", "This medicine was modified by another user. Reload and try again.");

            var trimmedName = req.Name.Trim();
            if (string.IsNullOrEmpty(trimmedName))
                throw AppException.Invalid("name", ["Medicine name is required."]);

            if (await _uow.Medicines.ExistsByNameAsync(trimmedName, id))
                throw AppException.Conflict("Duplicate medicine", $"A medicine named '{trimmedName}' already exists.");

            medicine.Name = trimmedName;
            medicine.Price = req.Price;
            medicine.Quantity = req.Quantity;
            medicine.LowStockThreshold = req.LowStockThreshold;

            try
            {
                await _uow.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                throw AppException.Conflict("Stale record", "This medicine was modified by another user. Reload and try again.");
            }

            return ToDto(medicine);
        }

        private static bool RowVersionMatches(byte[] current, string providedBase64)
        {
            try
            {
                var provided = Convert.FromBase64String(providedBase64);
                return current.SequenceEqual(provided);
            }
            catch (FormatException)
            {
                return false;
            }
        }

        public static MedicineDto ToDto(ClsMedicine m) => new(
            m.Id,
            m.Name,
            m.Price,
            m.Quantity,
            m.LowStockThreshold,
            IsLowStock: m.Quantity < m.LowStockThreshold,
            RowVersion: Convert.ToBase64String(m.RowVersion));
    }
}
