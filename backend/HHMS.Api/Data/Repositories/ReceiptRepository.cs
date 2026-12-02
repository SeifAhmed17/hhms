using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Data.Repositories
{
    public interface IReceiptRepository : IGenericRepository<ClsReceipt>
    {
        Task<AppointmentForPayment?> GetAppointmentForPaymentAsync(Guid appointmentId);
        Task<ReceiptDto?> GetDtoAsync(Guid id);
        Task<PagedResult<ReceiptDto>> SearchAsync(ReceiptFilter filter, int page, int pageSize);
    }

    public class ReceiptRepository : GenericRepository<ClsReceipt>, IReceiptRepository
    {
        public ReceiptRepository(AppDbContext db) : base(db) { }

        public Task<AppointmentForPayment?> GetAppointmentForPaymentAsync(Guid appointmentId) =>
            _db.Appointments.AsNoTracking()
                .Where(a => a.Id == appointmentId)
                .Select(a => new AppointmentForPayment(
                    a.Id,
                    a.AppointmentStatus,
                    a.Doctor.Department.ConsultationFee,
                    _set.Any(r => r.AppointmentId == a.Id)))
                .FirstOrDefaultAsync();

        public Task<ReceiptDto?> GetDtoAsync(Guid id) =>
            ToDtos(_set.AsNoTracking().Where(r => r.Id == id)).FirstOrDefaultAsync();

        public async Task<PagedResult<ReceiptDto>> SearchAsync(ReceiptFilter filter, int page, int pageSize)
        {
            var query = _set.AsNoTracking();

            if (filter.PatientId is Guid patientId)
                query = query.Where(r => r.Appointment.PatientId == patientId);
            if (filter.FromUtc is DateTime fromUtc)
                query = query.Where(r => r.PaidAt >= fromUtc);
            if (filter.ToUtc is DateTime toUtc)
                query = query.Where(r => r.PaidAt < toUtc);

            var total = await query.CountAsync();
            var items = await ToDtos(query
                    .OrderByDescending(r => r.PaidAt)
                    .ThenBy(r => r.Id)
                    .Skip((page - 1) * pageSize)
                    .Take(pageSize))
                .ToListAsync();

            return new PagedResult<ReceiptDto>(items, page, pageSize, total);
        }

        private static IQueryable<ReceiptDto> ToDtos(IQueryable<ClsReceipt> source) =>
            source.Select(r => new ReceiptDto
            {
                Id = r.Id,
                AppointmentId = r.AppointmentId,
                PatientName = r.Appointment.Patient.Person.FirstName + " " + r.Appointment.Patient.Person.LastName,
                DoctorName = "Dr. " + r.Appointment.Doctor.Person.FirstName + " " + r.Appointment.Doctor.Person.LastName,
                DepartmentName = r.Appointment.Doctor.Department.Name,
                AppointmentDateTime = DateTime.SpecifyKind(r.Appointment.AppointmentDateTime, DateTimeKind.Utc),
                PaymentMethod = r.PaymentMethod,
                Amount = r.Amount,
                PaidAt = DateTime.SpecifyKind(r.PaidAt, DateTimeKind.Utc),
                ReceptionistName = r.Receptionist.Person.FirstName + " " + r.Receptionist.Person.LastName,
                PatientId = r.Appointment.PatientId,
            });
    }
}
