using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IPrescriptionRepository : IGenericRepository<ClsPrescription>
    {
        Task<ClsAppointment?> GetAppointmentByIdAsync(Guid appointmentId);
        Task<bool> ExistsForAppointmentAsync(Guid appointmentId);
        Task<ClsPrescription?> GetByIdWithDetailsAsync(Guid id);
        Task ReplaceItemsAsync(ClsPrescription prescription, IEnumerable<ClsPrescriptionItem> items);
        Task<(List<ClsPrescription> Items, int TotalCount)> GetByPatientIdAsync(Guid patientId, int page, int pageSize);
        Task<(List<ClsPrescription> Items, int TotalCount)> GetQueueAsync(
            EnPrescriptionStatus? status,
            string? search,
            int page,
            int pageSize);
    }

    public class PrescriptionRepository : GenericRepository<ClsPrescription>, IPrescriptionRepository
    {
        public PrescriptionRepository(AppDbContext db) : base(db) { }

        public Task<ClsAppointment?> GetAppointmentByIdAsync(Guid appointmentId) =>
            _db.Appointments.FirstOrDefaultAsync(a => a.Id == appointmentId);

        public Task<bool> ExistsForAppointmentAsync(Guid appointmentId) =>
            _set.AnyAsync(p => p.AppointmentId == appointmentId);

        public Task<ClsPrescription?> GetByIdWithDetailsAsync(Guid id) =>
            BaseDetailsQuery().FirstOrDefaultAsync(p => p.Id == id);

        public async Task ReplaceItemsAsync(ClsPrescription prescription, IEnumerable<ClsPrescriptionItem> items)
        {
            _db.PrescriptionItems.RemoveRange(prescription.Items.ToList());
            foreach (var item in items)
            {
                item.PrescriptionId = prescription.Id;
                await _db.PrescriptionItems.AddAsync(item);
            }
            _db.Entry(prescription).State = EntityState.Modified;
        }

        public async Task<(List<ClsPrescription> Items, int TotalCount)> GetByPatientIdAsync(
            Guid patientId,
            int page,
            int pageSize)
        {
            var query = BaseDetailsQuery()
                .AsNoTracking()
                .Where(p => p.Appointment.PatientId == patientId);

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderByDescending(p => p.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return (items, totalCount);
        }

        public async Task<(List<ClsPrescription> Items, int TotalCount)> GetQueueAsync(
            EnPrescriptionStatus? status,
            string? search,
            int page,
            int pageSize)
        {
            var query = BaseDetailsQuery()
                .AsNoTracking()
                .AsQueryable();

            if (status.HasValue)
            {
                query = query.Where(p => p.PrescriptionStatus == status.Value);
            }

            if (!string.IsNullOrWhiteSpace(search))
            {
                var term = search.Trim();
                query = query.Where(p =>
                    (p.Appointment.Patient.Person.FirstName + " " + p.Appointment.Patient.Person.LastName)
                    .Contains(term));
            }

            var totalCount = await query.CountAsync();
            var items = await query
                .OrderBy(p => p.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return (items, totalCount);
        }

        private IQueryable<ClsPrescription> BaseDetailsQuery() =>
            _set
                .Include(p => p.Appointment)
                    .ThenInclude(a => a.Doctor)
                        .ThenInclude(d => d.Person)
                .Include(p => p.Appointment)
                    .ThenInclude(a => a.Patient)
                        .ThenInclude(pt => pt.Person)
                .Include(p => p.Pharmacist)
                    .ThenInclude(ph => ph!.Person)
                .Include(p => p.Items)
                    .ThenInclude(i => i.Medicine)
                .Include(p => p.Items)
                    .ThenInclude(i => i.DispensedMedicine);
    }
}
