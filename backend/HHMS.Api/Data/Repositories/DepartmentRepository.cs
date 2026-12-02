using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IDepartmentRepository : IGenericRepository<ClsDepartment>
    {
        Task<List<DepartmentDto>> ListAsync();
    }

    public class DepartmentRepository : GenericRepository<ClsDepartment>, IDepartmentRepository
    {
        public DepartmentRepository(AppDbContext db) : base(db) { }

        public Task<List<DepartmentDto>> ListAsync() =>
            _set.AsNoTracking()
                .OrderBy(d => d.Name)
                .Select(d => new DepartmentDto(d.Id, d.Name, d.ConsultationFee))
                .ToListAsync();
    }
}
