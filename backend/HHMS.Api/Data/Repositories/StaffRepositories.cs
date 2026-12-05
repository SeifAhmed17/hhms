using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    // ---------- Doctors ----------
    public interface IDoctorRepository : IGenericRepository<ClsDoctor>
    {
        Task<ClsDoctor?> GetByUserIdWithPersonAsync(Guid userId);
        Task<List<DoctorDto>> ListActiveAsync(Guid? departmentId, DateTimeOffset now);
        Task<ClsDoctor?> GetWithScheduleAsync(Guid id);
        Task<ClsDoctor?> GetWithScheduleForUpdateAsync(Guid id);
        Task<bool> ExistsAsync(Guid id);
        Task<List<ClsDoctorSchedule>> GetScheduleAsync(Guid doctorId);
        Task AddScheduleDayAsync(ClsDoctorSchedule day);
        void RemoveScheduleDay(ClsDoctorSchedule day);
    }

    public class DoctorRepository : GenericRepository<ClsDoctor>, IDoctorRepository
    {
        public DoctorRepository(AppDbContext db) : base(db) { }

        public Task<ClsDoctor?> GetByUserIdWithPersonAsync(Guid userId) =>
            _set.Include(d => d.Person).FirstOrDefaultAsync(d => d.UserId == userId);

        public Task<List<DoctorDto>> ListActiveAsync(Guid? departmentId, DateTimeOffset now) =>
            _set.AsNoTracking()
                .Where(d => departmentId == null || d.DepartmentId == departmentId)
                .Where(d => !(d.User.LockoutEnabled && d.User.LockoutEnd != null && d.User.LockoutEnd > now))
                .OrderBy(d => d.Department.Name).ThenBy(d => d.Person.FirstName).ThenBy(d => d.Person.LastName)
                .Select(d => new DoctorDto(
                    d.Id,
                    "Dr. " + d.Person.FirstName + " " + d.Person.LastName,
                    d.DepartmentId,
                    d.Department.Name,
                    d.Department.ConsultationFee,
                    d.AppointmentDurationMinutes))
                .ToListAsync();

        public Task<ClsDoctor?> GetWithScheduleAsync(Guid id) =>
            _set.AsNoTracking()
                .Include(d => d.DoctorSchedules)
                .Include(d => d.User)
                .FirstOrDefaultAsync(d => d.Id == id);

        public Task<ClsDoctor?> GetWithScheduleForUpdateAsync(Guid id) =>
            _set.Include(d => d.DoctorSchedules).FirstOrDefaultAsync(d => d.Id == id);

        public Task<bool> ExistsAsync(Guid id) => _set.AnyAsync(d => d.Id == id);

        public Task<List<ClsDoctorSchedule>> GetScheduleAsync(Guid doctorId) =>
            _db.DoctorSchedules.AsNoTracking()
                .Where(s => s.DoctorId == doctorId)
                .OrderBy(s => s.DayOfWeek)
                .ToListAsync();

        public async Task AddScheduleDayAsync(ClsDoctorSchedule day) => await _db.DoctorSchedules.AddAsync(day);

        public void RemoveScheduleDay(ClsDoctorSchedule day) => _db.DoctorSchedules.Remove(day);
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
    // ---------- All staff together (the admin's staff screens, ADM-01 to ADM-06) ----------
    public interface IStaffRepository
    {
        Task<PagedResult<StaffRowDto>> ListAsync(StaffQuery query);
        Task<StaffDetailDto?> GetDetailAsync(Guid id);

        /// <summary>The doctor, receptionist or pharmacist with this id, with person, phones and account, ready to change.</summary>
        Task<IStaffMember?> GetForUpdateAsync(Guid id);
    }

    public class StaffRepository : IStaffRepository
    {
        private readonly AppDbContext _db;

        public StaffRepository(AppDbContext db)
        {
            _db = db;
        }

        public async Task<PagedResult<StaffRowDto>> ListAsync(StaffQuery query)
        {
            var staff = AllStaff();
            if (query.Role is not null)
                staff = staff.Where(s => s.Role == query.Role);
            if (query.DepartmentId is not null)
                staff = staff.Where(s => s.DepartmentId == query.DepartmentId);
            if (!string.IsNullOrWhiteSpace(query.Search))
            {
                var term = query.Search.Trim();
                staff = staff.Where(s => (s.FirstName + " " + s.LastName).Contains(term) || s.Email!.Contains(term));
            }

            var total = await staff.CountAsync();
            var page = await staff
                .OrderBy(s => s.FirstName).ThenBy(s => s.LastName).ThenBy(s => s.Id)
                .Skip((query.Page - 1) * query.PageSize).Take(query.PageSize)
                .ToListAsync();

            var phones = await PhonesAsync(page.Select(s => s.PersonId));
            var items = page.Select(s => new StaffRowDto
            {
                Id = s.Id,
                Role = s.Role,
                FullName = s.FirstName + " " + s.LastName,
                Email = s.Email ?? "",
                DepartmentName = s.DepartmentName,
                PhoneNumbers = phones[s.PersonId].ToList(),
                Salary = s.Salary,
                IsActive = s.IsActive,
            }).ToList();

            return new PagedResult<StaffRowDto>(items, query.Page, query.PageSize, total);
        }

        public async Task<StaffDetailDto?> GetDetailAsync(Guid id)
        {
            var s = await AllStaff().FirstOrDefaultAsync(s => s.Id == id);
            if (s is null)
                return null;

            var phones = await PhonesAsync(new[] { s.PersonId });
            return new StaffDetailDto
            {
                Id = s.Id,
                Role = s.Role,
                Email = s.Email ?? "",
                FirstName = s.FirstName,
                LastName = s.LastName,
                NationalId = s.NationalId,
                PassportNumber = s.PassportNumber,
                Gender = s.Gender,
                DateOfBirth = s.DateOfBirth,
                Country = s.Country,
                Governorate = s.Governorate,
                PhoneNumbers = phones[s.PersonId].ToList(),
                Salary = s.Salary,
                DepartmentId = s.DepartmentId,
                AppointmentDurationMinutes = s.AppointmentDurationMinutes,
                IsActive = s.IsActive,
            };
        }

        public async Task<IStaffMember?> GetForUpdateAsync(Guid id)
        {
            IStaffMember? staff = await _db.Doctors.Include(d => d.Person.PhoneNumbers).Include(d => d.User).FirstOrDefaultAsync(d => d.Id == id);
            staff ??= await _db.Receptionists.Include(r => r.Person.PhoneNumbers).Include(r => r.User).FirstOrDefaultAsync(r => r.Id == id);
            staff ??= await _db.Pharmacists.Include(p => p.Person.PhoneNumbers).Include(p => p.User).FirstOrDefaultAsync(p => p.Id == id);
            return staff;
        }

        // Doctors, receptionists and pharmacists as one list (one SQL UNION ALL), joined to their person and account.
        private IQueryable<StaffFlat> AllStaff()
        {
            var jobs = _db.Doctors.Select(d => new StaffJob
                {
                    Id = d.Id,
                    PersonId = d.PersonId,
                    UserId = d.UserId,
                    Salary = d.Salary,
                    DepartmentId = d.DepartmentId,
                    DepartmentName = d.Department.Name,
                    AppointmentDurationMinutes = d.AppointmentDurationMinutes,
                })
                .Concat(_db.Receptionists.Select(r => new StaffJob
                {
                    Id = r.Id,
                    PersonId = r.PersonId,
                    UserId = r.UserId,
                    Salary = r.Salary,
                    DepartmentId = null,
                    DepartmentName = null,
                    AppointmentDurationMinutes = null,
                }))
                .Concat(_db.Pharmacists.Select(p => new StaffJob
                {
                    Id = p.Id,
                    PersonId = p.PersonId,
                    UserId = p.UserId,
                    Salary = p.Salary,
                    DepartmentId = null,
                    DepartmentName = null,
                    AppointmentDurationMinutes = null,
                }));

            var now = DateTimeOffset.UtcNow;
            return from job in jobs.AsNoTracking()
                   join person in _db.Persons on job.PersonId equals person.Id
                   join user in _db.Users on job.UserId equals user.Id
                   select new StaffFlat
                   {
                       Id = job.Id,
                       Role = user.UserType,
                       PersonId = job.PersonId,
                       Email = user.Email,
                       FirstName = person.FirstName,
                       LastName = person.LastName,
                       NationalId = person.NationalId,
                       PassportNumber = person.PassportNumber,
                       Gender = person.Gender,
                       DateOfBirth = person.DateOfBirth,
                       Country = person.Country,
                       Governorate = person.Governorate,
                       DepartmentId = job.DepartmentId,
                       DepartmentName = job.DepartmentName,
                       AppointmentDurationMinutes = job.AppointmentDurationMinutes,
                       Salary = job.Salary,
                       // Deactivated = locked out (ADM-05), the same rule as DoctorService.IsActive.
                       IsActive = !(user.LockoutEnabled && user.LockoutEnd != null && user.LockoutEnd > now),
                   };
        }

        private async Task<ILookup<Guid, string>> PhonesAsync(IEnumerable<Guid> personIds)
        {
            var ids = personIds.ToList();
            var phones = await _db.PhoneNumbers.AsNoTracking()
                .Where(p => ids.Contains(p.PersonId))
                .OrderBy(p => p.Number)
                .Select(p => new { p.PersonId, p.Number })
                .ToListAsync();
            return phones.ToLookup(p => p.PersonId, p => p.Number);
        }

        // The part of a staff member that lives in the doctor, receptionist or pharmacist table.
        private class StaffJob
        {
            public Guid Id { get; init; }
            public Guid PersonId { get; init; }
            public Guid UserId { get; init; }
            public decimal Salary { get; init; }
            public Guid? DepartmentId { get; init; }
            public string? DepartmentName { get; init; }
            public int? AppointmentDurationMinutes { get; init; }
        }

        // One staff member as one flat row: job, person and account together.
        private class StaffFlat
        {
            public Guid Id { get; init; }
            public EnUserType Role { get; init; }
            public Guid PersonId { get; init; }
            public string? Email { get; init; }
            public string FirstName { get; init; } = "";
            public string LastName { get; init; } = "";
            public string? NationalId { get; init; }
            public string? PassportNumber { get; init; }
            public EnGender Gender { get; init; }
            public DateOnly DateOfBirth { get; init; }
            public EnCountry Country { get; init; }
            public EnGovernorate? Governorate { get; init; }
            public Guid? DepartmentId { get; init; }
            public string? DepartmentName { get; init; }
            public int? AppointmentDurationMinutes { get; init; }
            public decimal Salary { get; init; }
            public bool IsActive { get; init; }
        }
    }
}
