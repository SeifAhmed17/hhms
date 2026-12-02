using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IMedicineRepository : IGenericRepository<ClsMedicine>
    {
        Task<bool> ExistsByNameAsync(string name, Guid? excludeId = null);
        Task<List<ClsMedicine>> GetByIdsAsync(IEnumerable<Guid> ids);
        Task<(List<ClsMedicine> Items, int TotalCount)> SearchAsync(
            string? search,
            bool inStockOnly,
            bool lowStockOnly,
            DateOnly today,
            int page,
            int pageSize);
    }

    public class MedicineRepository : GenericRepository<ClsMedicine>, IMedicineRepository
    {
        public MedicineRepository(AppDbContext db) : base(db) { }

        public Task<bool> ExistsByNameAsync(string name, Guid? excludeId = null)
        {
            var normalized = name.Trim().ToLower();
            return _set.AnyAsync(m =>
                m.Name.ToLower() == normalized &&
                (!excludeId.HasValue || m.Id != excludeId.Value));
        }

        public Task<List<ClsMedicine>> GetByIdsAsync(IEnumerable<Guid> ids)
        {
            var idList = ids.Distinct().ToList();
            return _set.Where(m => idList.Contains(m.Id)).ToListAsync();
        }

        public async Task<(List<ClsMedicine> Items, int TotalCount)> SearchAsync(
            string? search,
            bool inStockOnly,
            bool lowStockOnly,
            DateOnly today,
            int page,
            int pageSize)
        {
            var query = _set.AsNoTracking().AsQueryable();

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                query = query.Where(m => m.Name.Contains(term));
            }

            if (inStockOnly)
            {
                query = query.Where(m => m.Quantity > 0 && m.ExpiryDate >= today);
            }

            if (lowStockOnly)
            {
                query = query.Where(m => m.Quantity < m.LowStockThreshold);
            }

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderBy(m => m.Name)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return (items, totalCount);
        }
    }
}
