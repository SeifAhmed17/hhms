using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IPatientRepository : IGenericRepository<ClsPatient>
    {
        Task<ClsPatient?> GetByPersonIdAsync(Guid personId);

        /// <summary>The patient record of a login account, with the personal details loaded.</summary>
        Task<ClsPatient?> GetByUserIdWithPersonAsync(Guid userId);
        Task<PagedResult<ContactPatientDto>> SearchContactsAsync(string? search, int page, int pageSize);
        Task<ContactPatientDto?> GetContactAsync(Guid id);
        Task<PatientProfileDto?> GetProfileAsync(Guid id);
        Task<MedicalHistoryDto?> GetMedicalHistoryAsync(Guid id);
        Task<MedicalBackgroundDto?> GetBackgroundAsync(Guid id);
        Task<ClsPatient?> GetForUpdateAsync(Guid id);
        void MarkChanged(ClsPatient patient);
        Task<PagedResult<AdminPatientRowDto>> SearchForAdminAsync(AdminPatientQuery query);
        Task<AdminPatientDetailDto?> GetAdminDetailAsync(Guid id);
        Task<ClsPatient?> GetWithAccountAsync(Guid id);
    }

    public class PatientRepository : GenericRepository<ClsPatient>, IPatientRepository
    {
        public PatientRepository(AppDbContext db) : base(db) { }

        public Task<ClsPatient?> GetByPersonIdAsync(Guid personId) =>
            _set.FirstOrDefaultAsync(p => p.PersonId == personId);

        public Task<ClsPatient?> GetByUserIdWithPersonAsync(Guid userId) =>
            _set.Include(p => p.Person).FirstOrDefaultAsync(p => p.UserId == userId);

        public async Task<PagedResult<ContactPatientDto>> SearchContactsAsync(string? search, int page, int pageSize)
        {
            var query = Matching(_set.AsNoTracking(), search, byEmail: false);

            var total = await query.CountAsync();
            var items = await ToContacts(ByName(query)
                    .Skip((page - 1) * pageSize)
                    .Take(pageSize))
                .ToListAsync();

            return new PagedResult<ContactPatientDto>(items, page, pageSize, total);
        }

        public Task<ContactPatientDto?> GetContactAsync(Guid id) =>
            ToContacts(_set.AsNoTracking().Where(p => p.Id == id)).FirstOrDefaultAsync();

        public Task<PatientProfileDto?> GetProfileAsync(Guid id) =>
            _set.AsNoTracking()
                .Where(p => p.Id == id)
                .Select(p => new PatientProfileDto
                {
                    Id = p.Id,
                    Email = p.User != null ? p.User.Email : null,
                    FirstName = p.Person.FirstName,
                    LastName = p.Person.LastName,
                    NationalId = p.Person.NationalId,
                    PassportNumber = p.Person.PassportNumber,
                    Gender = p.Person.Gender,
                    DateOfBirth = p.Person.DateOfBirth,
                    Country = p.Person.Country,
                    Governorate = p.Person.Governorate,
                    PhoneNumbers = p.Person.PhoneNumbers.OrderBy(n => n.Number).Select(n => n.Number).ToList(),
                    RowVersion = p.RowVersion,
                })
                .FirstOrDefaultAsync();

        public Task<MedicalHistoryDto?> GetMedicalHistoryAsync(Guid id) =>
            _set.AsNoTracking()
                .Where(p => p.Id == id)
                .Select(p => new MedicalHistoryDto
                {
                    Patient = new MedicalHistoryPatientDto(
                        p.Id,
                        p.Person.FirstName + " " + p.Person.LastName,
                        p.Person.DateOfBirth,
                        p.Person.Gender),
                    Background = new MedicalBackgroundDto
                    {
                        BloodType = p.BloodType,
                        ChronicDiseases = p.ChronicDiseases,
                        Allergies = p.Allergies,
                        PastSurgeries = p.PastSurgeries,
                        FamilyHistory = p.FamilyHistory,
                        RowVersion = p.RowVersion,
                    },
                })
                .FirstOrDefaultAsync();

        public Task<MedicalBackgroundDto?> GetBackgroundAsync(Guid id) =>
            _set.AsNoTracking()
                .Where(p => p.Id == id)
                .Select(p => new MedicalBackgroundDto
                {
                    BloodType = p.BloodType,
                    ChronicDiseases = p.ChronicDiseases,
                    Allergies = p.Allergies,
                    PastSurgeries = p.PastSurgeries,
                    FamilyHistory = p.FamilyHistory,
                    RowVersion = p.RowVersion,
                })
                .FirstOrDefaultAsync();

        public Task<ClsPatient?> GetForUpdateAsync(Guid id) =>
            _set.Include(p => p.Person).ThenInclude(p => p.PhoneNumbers).FirstOrDefaultAsync(p => p.Id == id);

        public void MarkChanged(ClsPatient patient) => _db.Entry(patient).State = EntityState.Modified;

        public async Task<PagedResult<AdminPatientRowDto>> SearchForAdminAsync(AdminPatientQuery q)
        {
            var now = DateTimeOffset.UtcNow;
            var query = Matching(_set.AsNoTracking(), q.Search, byEmail: true);

            query = q.AccountStatus switch
            {
                EnAccountStatus.NoAccount => query.Where(p => p.User == null),
                EnAccountStatus.Deactivated => query.Where(p => p.User != null
                    && p.User.LockoutEnabled && p.User.LockoutEnd != null && p.User.LockoutEnd > now),
                EnAccountStatus.Active => query.Where(p => p.User != null
                    && !(p.User.LockoutEnabled && p.User.LockoutEnd != null && p.User.LockoutEnd > now)),
                _ => query,
            };

            var total = await query.CountAsync();
            var items = await ByName(query)
                .Skip((q.Page - 1) * q.PageSize)
                .Take(q.PageSize)
                .Select(p => new AdminPatientRowDto
                {
                    Id = p.Id,
                    FullName = p.Person.FirstName + " " + p.Person.LastName,
                    Email = p.User != null ? p.User.Email : null,
                    AccountStatus = p.User == null
                        ? EnAccountStatus.NoAccount
                        : p.User.LockoutEnabled && p.User.LockoutEnd != null && p.User.LockoutEnd > now
                            ? EnAccountStatus.Deactivated
                            : EnAccountStatus.Active,
                    NationalId = p.Person.NationalId,
                    PassportNumber = p.Person.PassportNumber,
                    Gender = p.Person.Gender,
                    DateOfBirth = p.Person.DateOfBirth,
                    Country = p.Person.Country,
                    Governorate = p.Person.Governorate,
                    PhoneNumbers = p.Person.PhoneNumbers.OrderBy(n => n.Number).Select(n => n.Number).ToList(),
                })
                .ToListAsync();

            return new PagedResult<AdminPatientRowDto>(items, q.Page, q.PageSize, total);
        }

        public Task<AdminPatientDetailDto?> GetAdminDetailAsync(Guid id)
        {
            var now = DateTimeOffset.UtcNow;
            return _set.AsNoTracking()
                .Where(p => p.Id == id)
                .Select(p => new AdminPatientDetailDto
                {
                    Id = p.Id,
                    FirstName = p.Person.FirstName,
                    LastName = p.Person.LastName,
                    NationalId = p.Person.NationalId,
                    PassportNumber = p.Person.PassportNumber,
                    Gender = p.Person.Gender,
                    DateOfBirth = p.Person.DateOfBirth,
                    Country = p.Person.Country,
                    Governorate = p.Person.Governorate,
                    PhoneNumbers = p.Person.PhoneNumbers.OrderBy(n => n.Number).Select(n => n.Number).ToList(),
                    RowVersion = p.RowVersion,
                    Account = p.User == null
                        ? null
                        : new PatientAccountDto
                        {
                            Email = p.User.Email ?? "",
                            Status = p.User.LockoutEnabled && p.User.LockoutEnd != null && p.User.LockoutEnd > now
                                ? EnAccountStatus.Deactivated
                                : EnAccountStatus.Active,
                        },
                })
                .FirstOrDefaultAsync();
        }

        public Task<ClsPatient?> GetWithAccountAsync(Guid id) =>
            _set.Include(p => p.User)
                .Include(p => p.Person).ThenInclude(p => p.PhoneNumbers)
                .FirstOrDefaultAsync(p => p.Id == id);

        private static IQueryable<ClsPatient> Matching(IQueryable<ClsPatient> query, string? search, bool byEmail)
        {
            if (string.IsNullOrWhiteSpace(search))
                return query;

            var term = search.Trim();
            var compact = term.Replace(" ", "");
            // Numbers are saved as +201001234567, so "01001234567" is searched without its 0.
            var phone = compact.TrimStart('+', '0');
            return query.Where(p =>
                (p.Person.FirstName + " " + p.Person.LastName).Contains(term)
                || (byEmail && p.User != null && p.User.Email!.Contains(term))
                || (p.Person.NationalId != null && p.Person.NationalId.Contains(compact))
                || (p.Person.PassportNumber != null && p.Person.PassportNumber.Contains(compact))
                || (phone != "" && p.Person.PhoneNumbers.Any(n => n.Number.Contains(phone))));
        }

        private static IQueryable<ClsPatient> ByName(IQueryable<ClsPatient> query) =>
            query.OrderBy(p => p.Person.FirstName).ThenBy(p => p.Person.LastName).ThenBy(p => p.Id);

        private static IQueryable<ContactPatientDto> ToContacts(IQueryable<ClsPatient> source) =>
            source.Select(p => new ContactPatientDto
            {
                Id = p.Id,
                FullName = p.Person.FirstName + " " + p.Person.LastName,
                FirstName = p.Person.FirstName,
                LastName = p.Person.LastName,
                NationalId = p.Person.NationalId,
                PassportNumber = p.Person.PassportNumber,
                Gender = p.Person.Gender,
                DateOfBirth = p.Person.DateOfBirth,
                Country = p.Person.Country,
                Governorate = p.Person.Governorate,
                PhoneNumbers = p.Person.PhoneNumbers.OrderBy(n => n.Number).Select(n => n.Number).ToList(),
                RowVersion = p.RowVersion,
            });
    }
}
