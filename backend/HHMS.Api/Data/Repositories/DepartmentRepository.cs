using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IDepartmentRepository : IGenericRepository<ClsDepartment>
    {
        Task<List<DepartmentDto>> ListAsync();
        Task<bool> NameTakenAsync(string name, Guid? exceptId);
        Task<bool> HasDoctorsAsync(Guid id);
    }

    public class DepartmentRepository : GenericRepository<ClsDepartment>, IDepartmentRepository
    {
        public DepartmentRepository(AppDbContext db) : base(db) { }

        public Task<List<DepartmentDto>> ListAsync() =>
            _set.AsNoTracking()
                .OrderBy(d => d.Name)
                .Select(d => new DepartmentDto(d.Id, d.Name, d.ConsultationFee))
                .ToListAsync();

        public Task<bool> NameTakenAsync(string name, Guid? exceptId) =>
            _set.AnyAsync(d => d.Name == name && (exceptId == null || d.Id != exceptId));

        public Task<bool> HasDoctorsAsync(Guid id) =>
            _db.Doctors.AnyAsync(d => d.DepartmentId == id);
    }
}
