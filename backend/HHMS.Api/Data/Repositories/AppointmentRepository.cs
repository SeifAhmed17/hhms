using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IAppointmentRepository : IGenericRepository<ClsAppointment>
    {
        Task<PagedResult<AppointmentSummaryDto>> SearchAsync(AppointmentFilter filter, int page, int pageSize, bool newestFirst);
        Task<List<AppointmentSummaryDto>> ListAsync(AppointmentFilter filter);
        Task<AppointmentSummaryDto?> GetSummaryAsync(Guid id);
        Task<AppointmentDetailDto?> GetDetailAsync(Guid id);
        Task<bool> HasAppointmentAsync(Guid doctorId, Guid patientId);
        Task<List<VisitDto>> ListVisitsAsync(Guid patientId);
        Task<List<DateTime>> GetBookedStartsAsync(Guid doctorId, DateTime fromUtc, DateTime toUtc);
        Task<(string DoctorName, DateTime Start)?> FindPatientClashAsync(Guid patientId, DateTime startUtc, DateTime endUtc);
        Task<AppointmentEvent?> GetEventDataAsync(Guid id, string eventName, string? reason);
    }

    public class AppointmentRepository : GenericRepository<ClsAppointment>, IAppointmentRepository
    {
        public AppointmentRepository(AppDbContext db) : base(db) { }

        public async Task<PagedResult<AppointmentSummaryDto>> SearchAsync(AppointmentFilter filter, int page, int pageSize, bool newestFirst)
        {
            var query = Filter(filter);
            var total = await query.CountAsync();

            var ordered = newestFirst
                ? query.OrderByDescending(a => a.AppointmentDateTime).ThenBy(a => a.Id)
                : query.OrderBy(a => a.AppointmentDateTime).ThenBy(a => a.Id);

            var items = await ToSummaries(ordered.Skip((page - 1) * pageSize).Take(pageSize)).ToListAsync();
            return new PagedResult<AppointmentSummaryDto>(items, page, pageSize, total);
        }

        public Task<List<AppointmentSummaryDto>> ListAsync(AppointmentFilter filter) =>
            ToSummaries(Filter(filter).OrderBy(a => a.AppointmentDateTime).ThenBy(a => a.Id)).ToListAsync();

        public Task<AppointmentSummaryDto?> GetSummaryAsync(Guid id) =>
            ToSummaries(_set.AsNoTracking().Where(a => a.Id == id)).FirstOrDefaultAsync();

        public Task<AppointmentDetailDto?> GetDetailAsync(Guid id) =>
            _set.AsNoTracking()
                .Where(a => a.Id == id)
                .Select(a => new AppointmentDetailDto
                {
                    Id = a.Id,
                    AppointmentDateTime = DateTime.SpecifyKind(a.AppointmentDateTime, DateTimeKind.Utc),
                    Status = a.AppointmentStatus,
                    Complaint = a.Complaint,
                    IsPaid = _db.Receipts.Any(r => r.AppointmentId == a.Id),
                    Doctor = new AppointmentDoctorDto(
                        a.Doctor.Id,
                        "Dr. " + a.Doctor.Person.FirstName + " " + a.Doctor.Person.LastName,
                        a.Doctor.Department.Name),
                    Patient = new AppointmentPatientDto(
                        a.Patient.Id,
                        a.Patient.Person.FirstName + " " + a.Patient.Person.LastName),
                    PrescriptionId = _db.Prescriptions.Where(p => p.AppointmentId == a.Id).Select(p => (Guid?)p.Id).FirstOrDefault(),
                    RowVersion = a.RowVersion,
                    Diagnosis = a.Diagnosis,
                    Notes = a.Notes,
                })
                .FirstOrDefaultAsync();

        public Task<bool> HasAppointmentAsync(Guid doctorId, Guid patientId) =>
            _set.AsNoTracking()
                .AnyAsync(a => a.DoctorId == doctorId && a.PatientId == patientId);

        public Task<List<VisitDto>> ListVisitsAsync(Guid patientId) =>
            _set.AsNoTracking()
                .Where(a => a.PatientId == patientId)
                .OrderByDescending(a => a.AppointmentDateTime)
                .ThenBy(a => a.Id)
                .Select(a => new VisitDto
                {
                    AppointmentId = a.Id,
                    AppointmentDateTime = DateTime.SpecifyKind(a.AppointmentDateTime, DateTimeKind.Utc),
                    Status = a.AppointmentStatus,
                    Complaint = a.Complaint,
                    Diagnosis = a.Diagnosis,
                    Notes = a.Notes,
                    DoctorName = "Dr. " + a.Doctor.Person.FirstName + " " + a.Doctor.Person.LastName,
                    PrescriptionId = _db.Prescriptions.Where(p => p.AppointmentId == a.Id).Select(p => (Guid?)p.Id).FirstOrDefault(),
                    RowVersion = a.RowVersion,
                })
                .ToListAsync();

        public Task<List<DateTime>> GetBookedStartsAsync(Guid doctorId, DateTime fromUtc, DateTime toUtc) =>
            _set.AsNoTracking()
                .Where(a => a.DoctorId == doctorId
                    && a.AppointmentStatus != EnAppointmentStatus.Cancelled
                    && a.AppointmentDateTime >= fromUtc
                    && a.AppointmentDateTime < toUtc)
                .Select(a => a.AppointmentDateTime)
                .ToListAsync();

        // A patient's open appointment (any doctor) that overlaps the given time.
        public async Task<(string DoctorName, DateTime Start)?> FindPatientClashAsync(Guid patientId, DateTime startUtc, DateTime endUtc)
        {
            var clash = await _set.AsNoTracking()
                .Where(a => a.PatientId == patientId
                    && (a.AppointmentStatus == EnAppointmentStatus.Booked || a.AppointmentStatus == EnAppointmentStatus.CheckedIn)
                    && a.AppointmentDateTime < endUtc
                    && a.AppointmentDateTime.AddMinutes(a.Doctor.AppointmentDurationMinutes) > startUtc)
                .Select(a => new { DoctorName = "Dr. " + a.Doctor.Person.FirstName + " " + a.Doctor.Person.LastName, a.AppointmentDateTime })
                .FirstOrDefaultAsync();
            return clash is null ? null : (clash.DoctorName, clash.AppointmentDateTime);
        }

        public Task<AppointmentEvent?> GetEventDataAsync(Guid id, string eventName, string? reason) =>
            _set.AsNoTracking()
                .Where(a => a.Id == id)
                .Select(a => new AppointmentEvent
                {
                    Event = eventName,
                    AppointmentId = a.Id,
                    AppointmentDateTime = DateTime.SpecifyKind(a.AppointmentDateTime, DateTimeKind.Utc),
                    DoctorName = "Dr. " + a.Doctor.Person.FirstName + " " + a.Doctor.Person.LastName,
                    DepartmentName = a.Doctor.Department.Name,
                    Patient = new AppointmentEventPatient(
                        a.Patient.Person.FirstName + " " + a.Patient.Person.LastName,
                        a.Patient.User != null ? a.Patient.User.Email : null,
                        a.Patient.Person.PhoneNumbers.OrderBy(p => p.Number).Select(p => p.Number).FirstOrDefault()),
                    Reason = reason,
                })
                .FirstOrDefaultAsync();

        private IQueryable<ClsAppointment> Filter(AppointmentFilter filter)
        {
            var query = _set.AsNoTracking();

            if (filter.DoctorId is Guid doctorId)
                query = query.Where(a => a.DoctorId == doctorId);
            if (filter.PatientId is Guid patientId)
                query = query.Where(a => a.PatientId == patientId);
            if (filter.Status is EnAppointmentStatus status)
                query = query.Where(a => a.AppointmentStatus == status);
            if (filter.FromUtc is DateTime fromUtc)
                query = query.Where(a => a.AppointmentDateTime >= fromUtc);
            if (filter.ToUtc is DateTime toUtc)
                query = query.Where(a => a.AppointmentDateTime < toUtc);
            if (filter.IsPaid is bool isPaid)
                query = query.Where(a => _db.Receipts.Any(r => r.AppointmentId == a.Id) == isPaid);

            return query;
        }

        private IQueryable<AppointmentSummaryDto> ToSummaries(IQueryable<ClsAppointment> source) =>
            source.Select(a => new AppointmentSummaryDto
            {
                Id = a.Id,
                AppointmentDateTime = DateTime.SpecifyKind(a.AppointmentDateTime, DateTimeKind.Utc),
                Status = a.AppointmentStatus,
                Complaint = a.Complaint,
                IsPaid = _db.Receipts.Any(r => r.AppointmentId == a.Id),
                Doctor = new AppointmentDoctorDto(
                    a.Doctor.Id,
                    "Dr. " + a.Doctor.Person.FirstName + " " + a.Doctor.Person.LastName,
                    a.Doctor.Department.Name),
                Patient = new AppointmentPatientDto(
                    a.Patient.Id,
                    a.Patient.Person.FirstName + " " + a.Patient.Person.LastName),
                PrescriptionId = _db.Prescriptions.Where(p => p.AppointmentId == a.Id).Select(p => (Guid?)p.Id).FirstOrDefault(),
                RowVersion = a.RowVersion,
            });
    }
}
