using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IPatientRepository : IGenericRepository<ClsPatient>
    {
        Task<ClsPatient?> GetByPersonIdAsync(Guid personId);

        /// <summary>The patient record of a login account, with the personal details loaded.</summary>
        Task<ClsPatient?> GetByUserIdWithPersonAsync(Guid userId);
    }

    public class PatientRepository : GenericRepository<ClsPatient>, IPatientRepository
    {
        public PatientRepository(AppDbContext db) : base(db) { }

        public Task<ClsPatient?> GetByPersonIdAsync(Guid personId) =>
            _set.FirstOrDefaultAsync(p => p.PersonId == personId);

        public Task<ClsPatient?> GetByUserIdWithPersonAsync(Guid userId) =>
            _set.Include(p => p.Person).FirstOrDefaultAsync(p => p.UserId == userId);
    }
}
