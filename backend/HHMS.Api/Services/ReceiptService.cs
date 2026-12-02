using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Services
{
    public class ReceiptService
    {
        private readonly IUnitOfWork _uow;

        public ReceiptService(IUnitOfWork uow)
        {
            _uow = uow;
        }

        public async Task<ReceiptDto> PayAsync(Guid appointmentId, Guid receptionistId, PayRequest req)
        {
            var appointment = await _uow.Receipts.GetAppointmentForPaymentAsync(appointmentId)
                ?? throw AppException.NotFound("Appointment not found");

            if (appointment.IsPaid)
                throw AlreadyPaid();
            if (appointment.Status == EnAppointmentStatus.Cancelled)
                throw AppException.Unprocessable("Appointment cancelled", "A cancelled appointment cannot be paid.");

            var receipt = new ClsReceipt
            {
                AppointmentId = appointment.Id,
                PaymentMethod = req.PaymentMethod!.Value,
                Amount = appointment.Fee,
                PaidAt = DateTime.UtcNow,
                ReceptionistId = receptionistId,
            };
            await _uow.Receipts.AddAsync(receipt);

            try
            {
                await _uow.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (ex.IsUniqueViolation())
            {
                throw AlreadyPaid();
            }

            return await _uow.Receipts.GetDtoAsync(receipt.Id)
                ?? throw AppException.NotFound("Receipt not found");
        }

        public async Task<ReceiptDto> GetByIdAsync(Guid id, Guid? onlyForPatientId)
        {
            var receipt = await _uow.Receipts.GetDtoAsync(id)
                ?? throw AppException.NotFound("Receipt not found");

            if (onlyForPatientId is not null && receipt.PatientId != onlyForPatientId)
                throw AppException.Forbidden("This receipt belongs to another patient.");

            return receipt;
        }

        public Task<PagedResult<ReceiptDto>> GetMineAsync(Guid patientId, PageQuery query) =>
            _uow.Receipts.SearchAsync(new ReceiptFilter { PatientId = patientId }, query.Page, query.PageSize);

        public Task<PagedResult<ReceiptDto>> SearchAsync(ReceiptSearchQuery query)
        {
            DateTime? fromUtc = null, toUtc = null;
            if (query.Date is DateOnly date)
                (fromUtc, toUtc) = HospitalClock.DaysToUtcRange(date, date);

            var filter = new ReceiptFilter { PatientId = query.PatientId, FromUtc = fromUtc, ToUtc = toUtc };
            return _uow.Receipts.SearchAsync(filter, query.Page, query.PageSize);
        }

        private static AppException AlreadyPaid() =>
            AppException.Conflict("Already paid", "This appointment is already paid.");
    }
}
