using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IPersonRepository : IGenericRepository<ClsPerson>
    {
        /// <summary>The person with this national ID or passport number, if the hospital already knows them.</summary>
        Task<ClsPerson?> FindByIdentityAsync(string? nationalId, string? passportNumber);
        Task<ClsPerson?> FindOtherByIdentityAsync(string? nationalId, string? passportNumber, Guid exceptPersonId);
        Task ReplacePhoneNumbersAsync(ClsPerson person, IEnumerable<string> numbers);
    }

    public class PersonRepository : GenericRepository<ClsPerson>, IPersonRepository
    {
        public PersonRepository(AppDbContext db) : base(db) { }

        public Task<ClsPerson?> FindByIdentityAsync(string? nationalId, string? passportNumber) =>
            _set.FirstOrDefaultAsync(p =>
                (nationalId != null && p.NationalId == nationalId) ||
                (passportNumber != null && p.PassportNumber == passportNumber));

        public Task<ClsPerson?> FindOtherByIdentityAsync(string? nationalId, string? passportNumber, Guid exceptPersonId) =>
            _set.FirstOrDefaultAsync(p => p.Id != exceptPersonId && (
                (nationalId != null && p.NationalId == nationalId) ||
                (passportNumber != null && p.PassportNumber == passportNumber)));

        public async Task ReplacePhoneNumbersAsync(ClsPerson person, IEnumerable<string> numbers)
        {
            var wanted = numbers.Distinct().ToList();
            var phones = _db.Set<ClsPhoneNumber>();

            phones.RemoveRange(person.PhoneNumbers.Where(p => !wanted.Contains(p.Number)).ToList());

            var kept = person.PhoneNumbers.Select(p => p.Number).ToHashSet();
            foreach (var number in wanted.Where(n => !kept.Contains(n)))
                await phones.AddAsync(new ClsPhoneNumber { PersonId = person.Id, Number = number });
        }
    }
}
