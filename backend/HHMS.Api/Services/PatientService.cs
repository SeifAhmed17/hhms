using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Services
{
    public class PatientService
    {
        private readonly IUnitOfWork _uow;

        public PatientService(IUnitOfWork uow)
        {
            _uow = uow;
        }

        public async Task<ContactPatientDto> RegisterWalkInAsync(PersonFieldsDto req)
        {
            var nationalId = Clean(req.NationalId);
            var passport = Clean(req.PassportNumber);

            var existing = await _uow.People.FindByIdentityAsync(nationalId, passport);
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
            foreach (var number in req.PhoneNumbers)
                person.PhoneNumbers.Add(new ClsPhoneNumber { Number = number.Trim() });

            var patient = new ClsPatient { Person = person };
            await _uow.People.AddAsync(person);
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

            var nationalId = Clean(req.NationalId);
            var passport = Clean(req.PassportNumber);

            var other = await _uow.People.FindOtherByIdentityAsync(nationalId, passport, patient.PersonId);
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
            await _uow.People.ReplacePhoneNumbersAsync(person, req.PhoneNumbers.Select(n => n.Trim()));
            _uow.Patients.MarkChanged(patient);

            await SaveAsync();
            return await GetByIdAsync(patient.Id);
        }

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
