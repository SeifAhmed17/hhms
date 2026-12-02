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
}
