using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IPersonRepository : IGenericRepository<ClsPerson>
    {
        /// <summary>The person with this national ID or passport number, if the hospital already knows them.</summary>
        Task<ClsPerson?> FindByIdentityAsync(string? nationalId, string? passportNumber);
    }

    public class PersonRepository : GenericRepository<ClsPerson>, IPersonRepository
    {
        public PersonRepository(AppDbContext db) : base(db) { }

        public Task<ClsPerson?> FindByIdentityAsync(string? nationalId, string? passportNumber) =>
            _set.FirstOrDefaultAsync(p =>
                (nationalId != null && p.NationalId == nationalId) ||
                (passportNumber != null && p.PassportNumber == passportNumber));
    }
}
