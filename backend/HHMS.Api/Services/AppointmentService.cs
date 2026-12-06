using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Services
{
    public class AppointmentService
    {
        public const string BookedEvent = "appointmentBooked";
        public const string CancelledEvent = "appointmentCancelled";

        private readonly IUnitOfWork _uow;
        private readonly DoctorService _doctors;
        private readonly AppointmentNotifier _notifier;
        private readonly ILogger<AppointmentService> _logger;

        public AppointmentService(IUnitOfWork uow, DoctorService doctors, AppointmentNotifier notifier, ILogger<AppointmentService> logger)
        {
            _uow = uow;
            _doctors = doctors;
            _notifier = notifier;
            _logger = logger;
        }

        public async Task<AppointmentSummaryDto> BookAsync(Guid patientId, CreateAppointmentRequest req)
        {
            var doctor = await _uow.Doctors.GetWithScheduleAsync(req.DoctorId!.Value)
                ?? throw AppException.NotFound("Doctor not found");
            if (!DoctorService.IsActive(doctor.User))
                throw AppException.Unprocessable("Doctor not available", "This doctor is not taking appointments.");

            if (await _uow.Patients.GetByIdAsync(patientId) is null)
                throw AppException.NotFound("Patient not found");

            var start = req.AppointmentDateTime!.Value.UtcDateTime;
            var availability = await _doctors.BuildAvailabilityAsync(doctor, HospitalClock.LocalDate(start));
            var slot = availability.Slots.FirstOrDefault(s => s.Start == start);
            if (slot is null || start <= DateTime.UtcNow)
                throw AppException.Unprocessable("Invalid time slot", "This time is not one of the doctor's slots, or it is in the past.");
            if (!slot.IsAvailable)
                throw SlotTaken();

            // ponytail: check then insert, so two bookings sent at the same instant could both pass.
            var clash = await _uow.Appointments.FindPatientClashAsync(
                patientId, start, start.AddMinutes(doctor.AppointmentDurationMinutes));
            if (clash is { } c)
                throw AppException.Conflict("Overlapping appointment",
                    $"Already booked at this time: {c.DoctorName} at {HospitalClock.LocalDateTime(c.Start):h:mm tt}. Cancel that appointment or choose another time.");

            var appointment = new ClsAppointment
            {
                Id = Guid.CreateVersion7(),
                DoctorId = doctor.Id,
                PatientId = patientId,
                AppointmentDateTime = start,
                AppointmentStatus = EnAppointmentStatus.Booked,
                Complaint = Clean(req.Complaint),
            };
            await _uow.Appointments.AddAsync(appointment);

            try
            {
                await _uow.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (ex.IsUniqueViolation())
            {
                throw SlotTaken();
            }

            await NotifyAsync(appointment.Id, BookedEvent, null);
            return await GetSummaryAsync(appointment.Id);
        }

        public Task<PagedResult<AppointmentSummaryDto>> GetMineAsync(Guid patientId, MyAppointmentsQuery query)
        {
            var filter = new AppointmentFilter
            {
                PatientId = patientId,
                Status = query.Status,
                IsPaid = query.IsPaid,
                FromUtc = query.From?.UtcDateTime,
                ToUtc = query.To?.UtcDateTime,
            };
            // Latest date first, upcoming and past alike.
            return _uow.Appointments.SearchAsync(filter, query.Page, query.PageSize, newestFirst: true);
        }

        public Task<PagedResult<AppointmentSummaryDto>> SearchAsync(AppointmentSearchQuery query)
        {
            DateTime? fromUtc = null, toUtc = null;
            if (query.Date is DateOnly date)
                (fromUtc, toUtc) = HospitalClock.DaysToUtcRange(date, date);

            var filter = new AppointmentFilter
            {
                DoctorId = query.DoctorId,
                PatientId = query.PatientId,
                Status = query.Status,
                IsPaid = query.IsPaid,
                FromUtc = fromUtc,
                ToUtc = toUtc,
            };
            return _uow.Appointments.SearchAsync(filter, query.Page, query.PageSize, newestFirst: false);
        }

        public Task<List<AppointmentSummaryDto>> GetDoctorAppointmentsAsync(Guid doctorId, DoctorDayQuery query)
        {
            var from = query.Date ?? query.From ?? query.To ?? HospitalClock.Today;
            var to = query.Date ?? query.To ?? from;
            if (to < from)
                throw AppException.Invalid("to", new[] { "The end date cannot be before the start date." });

            var (fromUtc, toUtc) = HospitalClock.DaysToUtcRange(from, to);
            return _uow.Appointments.ListAsync(new AppointmentFilter { DoctorId = doctorId, FromUtc = fromUtc, ToUtc = toUtc });
        }

        public async Task<AppointmentDetailDto> GetByIdAsync(Guid id, EnUserType role, Guid? profileId)
        {
            var appointment = await _uow.Appointments.GetDetailAsync(id)
                ?? throw AppException.NotFound("Appointment not found");

            if (role == EnUserType.Patient && appointment.Patient.Id != profileId)
                throw AppException.Forbidden("This appointment belongs to another patient.");
            if (role == EnUserType.Doctor && appointment.Doctor.Id != profileId)
                throw AppException.Forbidden("This appointment belongs to another doctor.");

            return role == EnUserType.Receptionist
                ? appointment with { Diagnosis = null, Notes = null }
                : appointment;
        }

        public async Task<AppointmentSummaryDto> CancelAsync(Guid id, CancelAppointmentRequest req, Guid? onlyForPatientId)
        {
            var appointment = await _uow.Appointments.GetByIdAsync(id)
                ?? throw AppException.NotFound("Appointment not found");

            if (onlyForPatientId is not null && appointment.PatientId != onlyForPatientId)
                throw AppException.Forbidden("This appointment belongs to another patient.");

            EnsureSameVersion(appointment, req.RowVersion!);

            if (appointment.AppointmentStatus != EnAppointmentStatus.Booked)
                throw AppException.Conflict("Cannot cancel", "Only booked appointments can be cancelled.");

            appointment.AppointmentStatus = EnAppointmentStatus.Cancelled;
            await SaveAsync();

            await NotifyAsync(appointment.Id, CancelledEvent, Clean(req.Reason));
            return await GetSummaryAsync(appointment.Id);
        }

        public async Task<AppointmentSummaryDto> CheckInAsync(Guid id, CheckInRequest req)
        {
            var appointment = await _uow.Appointments.GetByIdAsync(id)
                ?? throw AppException.NotFound("Appointment not found");

            EnsureSameVersion(appointment, req.RowVersion!);

            if (appointment.AppointmentStatus != EnAppointmentStatus.Booked)
                throw AppException.Conflict("Cannot check in", "Only booked appointments can be checked in.");
            if (HospitalClock.LocalDate(appointment.AppointmentDateTime) != HospitalClock.Today)
                throw AppException.Unprocessable("Not the appointment day", "Patients can only be checked in on the day of their appointment.");

            appointment.AppointmentStatus = EnAppointmentStatus.CheckedIn;
            await SaveAsync();

            return await GetSummaryAsync(appointment.Id);
        }

        public async Task<AppointmentDetailDto> UpdateVisitAsync(Guid id, Guid doctorId, UpdateVisitRequest req)
        {
            var appointment = await _uow.Appointments.GetByIdAsync(id)
                ?? throw AppException.NotFound("Appointment not found");

            if (appointment.DoctorId != doctorId)
                throw AppException.Forbidden("This appointment belongs to another doctor.");

            EnsureSameVersion(appointment, req.RowVersion!);

            if (appointment.AppointmentStatus is not (EnAppointmentStatus.CheckedIn or EnAppointmentStatus.Completed))
                throw AppException.Unprocessable("Visit not open", "The visit can only be recorded while the patient is checked in or after it is completed.");

            appointment.Complaint = Clean(req.Complaint);
            appointment.Diagnosis = Clean(req.Diagnosis);
            appointment.Notes = Clean(req.Notes);

            if (!string.IsNullOrWhiteSpace(appointment.Diagnosis) && appointment.AppointmentStatus == EnAppointmentStatus.CheckedIn)
                appointment.AppointmentStatus = EnAppointmentStatus.Completed;

            await SaveAsync();
            return await _uow.Appointments.GetDetailAsync(id)
                ?? throw AppException.NotFound("Appointment not found");
        }

        private async Task<AppointmentSummaryDto> GetSummaryAsync(Guid id) =>
            await _uow.Appointments.GetSummaryAsync(id)
                ?? throw AppException.NotFound("Appointment not found");

        private async Task SaveAsync()
        {
            try
            {
                await _uow.SaveChangesAsync();
            }
            catch (DbUpdateConcurrencyException)
            {
                throw StaleRecord();
            }
        }

        private async Task NotifyAsync(Guid appointmentId, string eventName, string? reason)
        {
            try
            {
                var data = await _uow.Appointments.GetEventDataAsync(appointmentId, eventName, reason);
                if (data is not null)
                    _notifier.Enqueue(data with
                    {
                        Patient = data.Patient with { Phone = PhoneFormatter.ToInternational(data.Patient.Phone) },
                    });
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not prepare {Event} for appointment {AppointmentId}", eventName, appointmentId);
            }
        }

        private static void EnsureSameVersion(ClsAppointment appointment, byte[] rowVersion)
        {
            if (!appointment.RowVersion.AsSpan().SequenceEqual(rowVersion))
                throw StaleRecord();
        }

        private static AppException SlotTaken() =>
            AppException.Conflict("Slot taken", "This time slot was just booked. Please choose another one.");

        private static AppException StaleRecord() =>
            AppException.Conflict("Appointment changed", "Someone else changed this appointment. Reload it and try again.");

        private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
