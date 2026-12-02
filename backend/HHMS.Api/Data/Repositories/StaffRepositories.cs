using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    // ---------- Doctors ----------
    public interface IDoctorRepository : IGenericRepository<ClsDoctor>
    {
        Task<ClsDoctor?> GetByUserIdWithPersonAsync(Guid userId);
    }

    public class DoctorRepository : GenericRepository<ClsDoctor>, IDoctorRepository
    {
        public DoctorRepository(AppDbContext db) : base(db) { }

        public Task<ClsDoctor?> GetByUserIdWithPersonAsync(Guid userId) =>
            _set.Include(d => d.Person).FirstOrDefaultAsync(d => d.UserId == userId);
    }

    // ---------- Receptionists ----------
    public interface IReceptionistRepository : IGenericRepository<ClsReceptionist>
    {
        Task<ClsReceptionist?> GetByUserIdWithPersonAsync(Guid userId);
    }

    public class ReceptionistRepository : GenericRepository<ClsReceptionist>, IReceptionistRepository
    {
        public ReceptionistRepository(AppDbContext db) : base(db) { }

        public Task<ClsReceptionist?> GetByUserIdWithPersonAsync(Guid userId) =>
            _set.Include(r => r.Person).FirstOrDefaultAsync(r => r.UserId == userId);
    }

    // ---------- Pharmacists ----------
    public interface IPharmacistRepository : IGenericRepository<ClsPharmacist>
    {
        Task<ClsPharmacist?> GetByUserIdWithPersonAsync(Guid userId);
    }

    public class PharmacistRepository : GenericRepository<ClsPharmacist>, IPharmacistRepository
    {
        public PharmacistRepository(AppDbContext db) : base(db) { }

        public Task<ClsPharmacist?> GetByUserIdWithPersonAsync(Guid userId) =>
            _set.Include(p => p.Person).FirstOrDefaultAsync(p => p.UserId == userId);
    }
}
