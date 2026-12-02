using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Services
{
    public class PrescriptionService
    {
        private readonly IUnitOfWork _uow;

        public PrescriptionService(IUnitOfWork uow)
        {
            _uow = uow;
        }

        public async Task<PrescriptionDto> CreateAsync(
            Guid appointmentId,
            Guid doctorId,
            CreatePrescriptionRequest req)
        {
            var appointment = await _uow.Prescriptions.GetAppointmentByIdAsync(appointmentId)
                ?? throw AppException.NotFound("Appointment not found", $"Appointment '{appointmentId}' was not found.");

            if (appointment.DoctorId != doctorId)
                throw new AppException(403, "Forbidden", "You can only write prescriptions for your own appointments.");

            if (appointment.AppointmentStatus == EnAppointmentStatus.Cancelled)
                throw AppException.Unprocessable("Appointment cancelled", "A cancelled appointment cannot get a prescription.");

            if (await _uow.Prescriptions.ExistsForAppointmentAsync(appointmentId))
                throw AppException.Conflict("Prescription already exists", "This appointment already has a prescription.");

            await ValidateItemsAsync(req.Items);

            var prescription = new ClsPrescription
            {
                AppointmentId = appointmentId,
                AdditionalNotes = string.IsNullOrWhiteSpace(req.AdditionalNotes) ? null : req.AdditionalNotes.Trim(),
                PrescriptionStatus = EnPrescriptionStatus.Pending,
                CreatedAt = DateTime.UtcNow,
                Items = req.Items.Select(i => new ClsPrescriptionItem
                {
                    MedicineId = i.MedicineId,
                    Dosage = i.Dosage.Trim(),
                    Quantity = i.Quantity
                }).ToList()
            };

            await _uow.Prescriptions.AddAsync(prescription);
            try
            {
                await _uow.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (ex.IsUniqueViolation())
            {
                throw AppException.Conflict("Prescription already exists", "This appointment already has a prescription.");
            }

            var created = await _uow.Prescriptions.GetByIdWithDetailsAsync(prescription.Id)
                ?? throw new InvalidOperationException("Failed to reload created prescription.");

            return ToDto(created, includeStockInfo: false);
        }

        public async Task<PrescriptionDto> UpdateAsync(
            Guid id,
            Guid doctorId,
            UpdatePrescriptionRequest req)
        {
            var prescription = await _uow.Prescriptions.GetByIdWithDetailsAsync(id)
                ?? throw AppException.NotFound("Prescription not found", $"Prescription '{id}' was not found.");

            if (prescription.Appointment.DoctorId != doctorId)
                throw new AppException(403, "Forbidden", "You can only edit prescriptions you wrote.");

            if (prescription.PrescriptionStatus != EnPrescriptionStatus.Pending)
                throw AppException.Conflict("Already dispensed", "A dispensed prescription cannot be edited.");

            if (!RowVersionMatches(prescription.RowVersion, req.RowVersion))
                throw AppException.Conflict("Stale record", "This prescription was modified by another user. Reload and try again.");

            await ValidateItemsAsync(req.Items);

            prescription.AdditionalNotes = string.IsNullOrWhiteSpace(req.AdditionalNotes) ? null : req.AdditionalNotes.Trim();
            await _uow.Prescriptions.ReplaceItemsAsync(prescription, req.Items.Select(item => new ClsPrescriptionItem
            {
                MedicineId = item.MedicineId,
                Dosage = item.Dosage.Trim(),
                Quantity = item.Quantity
            }));

            try
            {
                await _uow.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                throw AppException.Conflict("Stale record", "This prescription was modified by another user. Reload and try again.");
            }

            var updated = await _uow.Prescriptions.GetByIdWithDetailsAsync(id)
                ?? throw new InvalidOperationException("Failed to reload updated prescription.");

            return ToDto(updated, includeStockInfo: false);
        }

        public async Task<PrescriptionDto> GetByIdAsync(
            Guid id,
            EnUserType callerRole,
            Guid? callerProfileId)
        {
            var prescription = await _uow.Prescriptions.GetByIdWithDetailsAsync(id)
                ?? throw AppException.NotFound("Prescription not found", $"Prescription '{id}' was not found.");

            if (callerRole == EnUserType.Patient && prescription.Appointment.PatientId != callerProfileId)
                throw new AppException(403, "Forbidden", "You can only view your own prescriptions.");

            if (callerRole == EnUserType.Doctor && prescription.Appointment.DoctorId != callerProfileId)
                throw new AppException(403, "Forbidden", "You can only view prescriptions you wrote.");

            return ToDto(prescription, includeStockInfo: callerRole == EnUserType.Pharmacist);
        }

        public async Task<PagedResult<PrescriptionDto>> GetMineAsync(
            Guid patientId,
            int page,
            int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var (items, totalCount) = await _uow.Prescriptions.GetByPatientIdAsync(patientId, page, pageSize);
            var dtos = items.Select(p => ToDto(p, includeStockInfo: false)).ToList();
            return new PagedResult<PrescriptionDto>(dtos, page, pageSize, totalCount);
        }

        public async Task<PagedResult<PrescriptionDto>> GetQueueAsync(
            EnPrescriptionStatus? status,
            string? search,
            EnUserType callerRole,
            int page,
            int pageSize)
        {
            page = Math.Max(1, page);
            pageSize = Math.Clamp(pageSize, 1, 100);

            var (items, totalCount) = await _uow.Prescriptions.GetQueueAsync(status, search, page, pageSize);
            var includeStock = callerRole == EnUserType.Pharmacist;
            var dtos = items.Select(p => ToDto(p, includeStock)).ToList();
            return new PagedResult<PrescriptionDto>(dtos, page, pageSize, totalCount);
        }

        public async Task<PrescriptionDto> DispenseAsync(
            Guid id,
            Guid pharmacistId,
            DispensePrescriptionRequest req)
        {
            await using var tx = await _uow.BeginTransactionAsync();

            var prescription = await _uow.Prescriptions.GetByIdWithDetailsAsync(id)
                ?? throw AppException.NotFound("Prescription not found", $"Prescription '{id}' was not found.");

            if (prescription.PrescriptionStatus != EnPrescriptionStatus.Pending)
                throw AppException.Conflict("Already dispensed", "This prescription has already been dispensed.");

            if (!RowVersionMatches(prescription.RowVersion, req.RowVersion))
                throw AppException.Conflict("Stale record", "This prescription was modified by another user. Reload and try again.");

            var today = HospitalClock.Today;
            var problemItems = new Dictionary<string, string[]>();

            foreach (var item in prescription.Items)
            {
                var med = item.Medicine;
                var reasons = new List<string>();

                if (med.ExpiryDate < today)
                    reasons.Add($"Expired on {med.ExpiryDate:yyyy-MM-dd}.");

                if (med.Quantity < item.Quantity)
                    reasons.Add($"Insufficient stock: requested {item.Quantity}, available {med.Quantity}.");

                if (reasons.Count > 0)
                    problemItems[med.Name] = reasons.ToArray();
            }

            if (problemItems.Count > 0)
            {
                throw new AppException(
                    422,
                    "Cannot dispense prescription.",
                    "One or more medicines are expired or have insufficient stock.",
                    problemItems);
            }

            var lowStockMedicines = new List<MedicineDto>();
            foreach (var item in prescription.Items)
            {
                var med = item.Medicine;
                med.Quantity -= item.Quantity;

                if (med.Quantity < med.LowStockThreshold)
                {
                    lowStockMedicines.Add(MedicineService.ToDto(med, today));
                }
            }

            prescription.PrescriptionStatus = EnPrescriptionStatus.Dispensed;
            prescription.DispensedAt = DateTime.UtcNow;
            prescription.PharmacistId = pharmacistId;

            try
            {
                await _uow.SaveChangesAsync();
                await tx.CommitAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                throw AppException.Conflict("Stale record", "The prescription or medicine stock changed concurrently. Reload and try again.");
            }

            var updated = await _uow.Prescriptions.GetByIdWithDetailsAsync(id)
                ?? throw new InvalidOperationException("Failed to reload dispensed prescription.");

            return ToDto(updated, includeStockInfo: true) with { LowStockMedicines = lowStockMedicines };
        }

        private async Task ValidateItemsAsync(List<PrescriptionItemRequest> items)
        {
            if (items.Count == 0)
                throw AppException.Invalid("items", ["At least one medicine item is required."]);

            if (items.GroupBy(i => i.MedicineId).Any(g => g.Count() > 1))
                throw AppException.Invalid("items", ["Duplicate medicines in the same prescription are not allowed."]);

            var requestedIds = items.Select(i => i.MedicineId).Distinct().ToList();
            var foundMedicines = await _uow.Medicines.GetByIdsAsync(requestedIds);
            var foundIds = foundMedicines.Select(m => m.Id).ToHashSet();

            var missing = requestedIds.Where(id => !foundIds.Contains(id)).ToList();
            if (missing.Count > 0)
                throw AppException.NotFound("Medicine not found", $"Medicine(s) not found: {string.Join(", ", missing)}");
        }

        private static bool RowVersionMatches(byte[] current, string providedBase64)
        {
            try
            {
                var provided = Convert.FromBase64String(providedBase64);
                return current.SequenceEqual(provided);
            }
            catch (FormatException)
            {
                return false;
            }
        }

        private static PrescriptionDto ToDto(ClsPrescription p, bool includeStockInfo)
        {
            var today = HospitalClock.Today;
            var doctorName = $"Dr. {p.Appointment.Doctor.Person.FirstName} {p.Appointment.Doctor.Person.LastName}".Trim();
            var patientName = $"{p.Appointment.Patient.Person.FirstName} {p.Appointment.Patient.Person.LastName}".Trim();

            var dispensedBy = p.Pharmacist is null
                ? null
                : $"{p.Pharmacist.Person.FirstName} {p.Pharmacist.Person.LastName}".Trim();

            var itemDtos = p.Items.Select(i => new PrescriptionItemDto(
                i.Id,
                i.MedicineId,
                i.Medicine.Name,
                i.Dosage,
                i.Quantity,
                i.Medicine.Price,
                StockQuantity: includeStockInfo ? i.Medicine.Quantity : null,
                IsExpired: includeStockInfo ? i.Medicine.ExpiryDate < today : null)).ToList();

            return new PrescriptionDto(
                p.Id,
                p.AppointmentId,
                DateTime.SpecifyKind(p.CreatedAt, DateTimeKind.Utc),
                p.PrescriptionStatus,
                p.AdditionalNotes,
                new PrescriptionPersonSummaryDto(p.Appointment.DoctorId, doctorName),
                new PrescriptionPersonSummaryDto(p.Appointment.PatientId, patientName),
                itemDtos,
                p.DispensedAt is DateTime dispensedAt ? DateTime.SpecifyKind(dispensedAt, DateTimeKind.Utc) : null,
                dispensedBy,
                Convert.ToBase64String(p.RowVersion));
        }
    }
}
