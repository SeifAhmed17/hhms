using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Services
{
    public class PatientService
    {
        private readonly IUnitOfWork _uow;
        private readonly UserManager<ClsApplicationUser> _users;

        public PatientService(IUnitOfWork uow, UserManager<ClsApplicationUser> users)
        {
            _uow = uow;
            _users = users;
        }

        public async Task<ContactPatientDto> RegisterWalkInAsync(PersonFieldsDto req)
        {
            var nationalId = Clean(req.NationalId);
            var passport = Clean(req.PassportNumber);

            var existing = await _uow.Persons.FindByIdentityAsync(nationalId, passport);
            if (existing is not null)
                throw await IdentityTakenAsync(existing);

            var person = new ClsPerson
            {
                FirstName = req.FirstName.Trim(),
                LastName = req.LastName.Trim(),
                NationalId = nationalId,
                PassportNumber = passport,
                Gender = req.Gender!.Value,
                DateOfBirth = req.DateOfBirth!.Value,
                Country = req.Country!.Value,
                Governorate = req.Governorate,
            };
            foreach (var number in PhoneFormatter.Normalize(req.PhoneNumbers))
                person.PhoneNumbers.Add(new ClsPhoneNumber { Number = number });

            var patient = new ClsPatient { Person = person };
            await _uow.Persons.AddAsync(person);
            await _uow.Patients.AddAsync(patient);
            await SaveAsync();

            return await GetByIdAsync(patient.Id);
        }

        public Task<PagedResult<ContactPatientDto>> SearchAsync(PatientSearchQuery query) =>
            _uow.Patients.SearchContactsAsync(query.Search, query.Page, query.PageSize);

        public async Task<ContactPatientDto> GetByIdAsync(Guid id) =>
            await _uow.Patients.GetContactAsync(id)
                ?? throw AppException.NotFound("Patient not found");

        public async Task<ContactPatientDto> UpdateAsync(Guid id, UpdatePatientRequest req)
        {
            var patient = await _uow.Patients.GetForUpdateAsync(id)
                ?? throw AppException.NotFound("Patient not found");

            if (!patient.RowVersion.AsSpan().SequenceEqual(req.RowVersion))
                throw StaleRecord();

            await ApplyPersonFieldsAsync(patient, req);

            await SaveAsync();
            return await GetByIdAsync(patient.Id);
        }

        public Task<PagedResult<AdminPatientRowDto>> SearchForAdminAsync(AdminPatientQuery query) =>
            _uow.Patients.SearchForAdminAsync(query);

        public async Task<AdminPatientDetailDto> GetForAdminAsync(Guid id) =>
            await _uow.Patients.GetAdminDetailAsync(id)
                ?? throw AppException.NotFound("Patient not found");

        public async Task<AdminPatientDetailDto> UpdateForAdminAsync(Guid id, AdminUpdatePatientRequest req)
        {
            var patient = await _uow.Patients.GetWithAccountAsync(id)
                ?? throw AppException.NotFound("Patient not found");

            if (!patient.RowVersion.AsSpan().SequenceEqual(req.RowVersion))
                throw StaleRecord();

            var email = Clean(req.Email);
            if (email is not null)
            {
                if (patient.User is null)
                    throw NoAccount();

                var owner = await _users.FindByEmailAsync(email);
                if (owner is not null && owner.Id != patient.User.Id)
                    throw AppException.Conflict("Email already registered", "This email already has an account.");
            }

            await ApplyPersonFieldsAsync(patient, req);

            await using var transaction = await _uow.BeginTransactionAsync();
            await SaveAsync();
            if (email is not null && !string.Equals(patient.User!.Email, email, StringComparison.OrdinalIgnoreCase))
            {
                Check(await _users.SetEmailAsync(patient.User, email), "email");
                Check(await _users.SetUserNameAsync(patient.User, email), "email");
            }
            await transaction.CommitAsync();

            return await GetForAdminAsync(id);
        }

        public async Task DeactivateAccountAsync(Guid id)
        {
            var user = await GetAccountAsync(id);
            if (!user.LockoutEnabled)
                Check(await _users.SetLockoutEnabledAsync(user, true), "id");
            Check(await _users.SetLockoutEndDateAsync(user, DateTimeOffset.MaxValue), "id");
        }

        public async Task ActivateAccountAsync(Guid id)
        {
            var user = await GetAccountAsync(id);
            if (user.LockoutEnabled)
                Check(await _users.SetLockoutEndDateAsync(user, null), "id");
        }

        public async Task<PatientProfileDto> GetMyProfileAsync(Guid patientId) =>
            await _uow.Patients.GetProfileAsync(patientId)
                ?? throw AppException.NotFound("Patient not found");

        public async Task<PatientProfileDto> UpdateMyProfileAsync(Guid patientId, UpdateMyProfileRequest req)
        {
            var patient = await _uow.Patients.GetForUpdateAsync(patientId)
                ?? throw AppException.NotFound("Patient not found");

            if (!patient.RowVersion.AsSpan().SequenceEqual(req.RowVersion))
                throw StaleRecord();

            var person = patient.Person;
            person.FirstName = req.FirstName.Trim();
            person.LastName = req.LastName.Trim();
            person.Gender = req.Gender!.Value;
            person.DateOfBirth = req.DateOfBirth!.Value;
            person.Country = req.Country!.Value;
            person.Governorate = req.Governorate;
            await _uow.Persons.ReplacePhoneNumbersAsync(person, PhoneFormatter.Normalize(req.PhoneNumbers));
            _uow.Patients.MarkChanged(patient);

            await SaveAsync();
            return await GetMyProfileAsync(patientId);
        }

        public async Task<MedicalHistoryDto> GetMedicalHistoryAsync(Guid patientId, EnUserType role, Guid? callerProfileId)
        {
            var history = await _uow.Patients.GetMedicalHistoryAsync(patientId)
                ?? throw AppException.NotFound("Patient not found");

            if (role == EnUserType.Doctor)
            {
                if (callerProfileId is not Guid doctorId || !await _uow.Appointments.HasAppointmentAsync(doctorId, patientId))
                    throw AppException.Forbidden("You have no appointments with this patient.");
            }

            return history with { Visits = await _uow.Appointments.ListVisitsAsync(patientId) };
        }

        public Task<MedicalHistoryDto> GetMyMedicalHistoryAsync(Guid patientId) =>
            GetMedicalHistoryAsync(patientId, EnUserType.Patient, patientId);

        public async Task<MedicalBackgroundDto> UpdateBackgroundAsync(Guid patientId, Guid doctorId, UpdateBackgroundRequest req)
        {
            var patient = await _uow.Patients.GetForUpdateAsync(patientId)
                ?? throw AppException.NotFound("Patient not found");

            if (!await _uow.Appointments.HasAppointmentAsync(doctorId, patientId))
                throw AppException.Forbidden("You have no appointments with this patient.");

            if (!patient.RowVersion.AsSpan().SequenceEqual(req.RowVersion))
                throw StaleRecord();

            patient.BloodType = req.BloodType;
            patient.ChronicDiseases = Clean(req.ChronicDiseases);
            patient.Allergies = Clean(req.Allergies);
            patient.PastSurgeries = Clean(req.PastSurgeries);
            patient.FamilyHistory = Clean(req.FamilyHistory);
            _uow.Patients.MarkChanged(patient);

            await SaveAsync();
            return await _uow.Patients.GetBackgroundAsync(patientId)
                ?? throw AppException.NotFound("Patient not found");
        }

        private async Task ApplyPersonFieldsAsync(ClsPatient patient, PersonFieldsDto req)
        {
            var nationalId = Clean(req.NationalId);
            var passport = Clean(req.PassportNumber);

            var other = await _uow.Persons.FindOtherByIdentityAsync(nationalId, passport, patient.PersonId);
            if (other is not null)
                throw await IdentityTakenAsync(other);

            var person = patient.Person;
            person.FirstName = req.FirstName.Trim();
            person.LastName = req.LastName.Trim();
            person.NationalId = nationalId;
            person.PassportNumber = passport;
            person.Gender = req.Gender!.Value;
            person.DateOfBirth = req.DateOfBirth!.Value;
            person.Country = req.Country!.Value;
            person.Governorate = req.Governorate;
            await _uow.Persons.ReplacePhoneNumbersAsync(person, PhoneFormatter.Normalize(req.PhoneNumbers));
            _uow.Patients.MarkChanged(patient);
        }

        private async Task<ClsApplicationUser> GetAccountAsync(Guid id)
        {
            var patient = await _uow.Patients.GetWithAccountAsync(id)
                ?? throw AppException.NotFound("Patient not found");
            return patient.User ?? throw NoAccount();
        }

        private static void Check(IdentityResult result, string field)
        {
            if (!result.Succeeded)
                throw AppException.Invalid(field, result.Errors.Select(e => e.Description));
        }

        private static AppException NoAccount() =>
            AppException.Unprocessable("No login account",
                "This patient has no login account. They can create one by signing up with their national ID or passport number.");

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
            catch (DbUpdateException ex) when (ex.IsUniqueViolation())
            {
                throw AppException.Conflict("ID already registered", "This national ID or passport number is already registered.");
            }
        }

        private async Task<AppException> IdentityTakenAsync(ClsPerson person)
        {
            var patient = await _uow.Patients.GetByPersonIdAsync(person.Id);
            return new AppException(StatusCodes.Status409Conflict, "ID already registered",
                patient is null
                    ? "This national ID or passport number belongs to a staff member."
                    : "This national ID or passport number already belongs to a patient.")
            {
                Extensions = new Dictionary<string, object?> { ["patientId"] = patient?.Id },
            };
        }

        private static AppException StaleRecord() =>
            AppException.Conflict("Patient changed", "Someone else changed this patient. Reload it and try again.");

        private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
