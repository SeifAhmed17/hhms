using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Services
{
    /// <summary>
    /// The admin's staff management (SRS ADM-01 to ADM-06): create, list, open and edit doctors, receptionists
    /// and pharmacists, deactivate and reactivate their accounts, and set a new password.
    /// Accounts are stored by ASP.NET Core Identity (UserManager); persons and job records through the Unit of Work.
    /// </summary>
    public class StaffService
    {
        private readonly IUnitOfWork _uow;
        private readonly UserManager<ClsApplicationUser> _users;

        public StaffService(IUnitOfWork uow, UserManager<ClsApplicationUser> users)
        {
            _uow = uow;
            _users = users;
        }

        // ADM-02
        public Task<PagedResult<StaffRowDto>> ListAsync(StaffQuery query) => _uow.Staff.ListAsync(query);

        // ADM-03
        public async Task<StaffDetailDto> GetAsync(Guid id) =>
            await _uow.Staff.GetDetailAsync(id) ?? throw NotFound();

        // ADM-01
        public async Task<StaffDetailDto> CreateAsync(CreateStaffRequest req)
        {
            var role = req.Role!.Value;
            if (role is not (EnUserType.Doctor or EnUserType.Receptionist or EnUserType.Pharmacist))
                throw AppException.Invalid("role", new[] { "Choose Doctor, Receptionist or Pharmacist." });
            if (role == EnUserType.Doctor)
                await CheckDoctorFieldsAsync(req);

            var email = req.Email.Trim();
            if (await _users.FindByEmailAsync(email) is not null)
                throw EmailTaken();

            var nationalId = Clean(req.NationalId);
            var passport = Clean(req.PassportNumber);
            if (await _uow.Persons.FindByIdentityAsync(nationalId, passport) is not null)
                throw IdentityTaken();

            // Account, person and job record are saved together: if one part fails, nothing is saved.
            await using var transaction = await _uow.BeginTransactionAsync();

            var user = new ClsApplicationUser { UserName = email, Email = email, UserType = role };
            Check(await _users.CreateAsync(user, req.Password), "password"); // also checks the password rules

            var person = new ClsPerson();
            CopyPersonFields(person, req, nationalId, passport);
            foreach (var number in req.PhoneNumbers.Select(n => n.Trim()).Distinct())
                person.PhoneNumbers.Add(new ClsPhoneNumber { Number = number });

            var salary = req.Salary!.Value;
            Guid id;
            if (role == EnUserType.Doctor)
            {
                var doctor = new ClsDoctor
                {
                    UserId = user.Id,
                    Person = person,
                    Salary = salary,
                    DepartmentId = req.DepartmentId!.Value,
                    AppointmentDurationMinutes = req.AppointmentDurationMinutes!.Value,
                };
                await _uow.Doctors.AddAsync(doctor); // working hours are set later, on the doctor's schedule page
                id = doctor.Id;
            }
            else if (role == EnUserType.Receptionist)
            {
                var receptionist = new ClsReceptionist { UserId = user.Id, Person = person, Salary = salary };
                await _uow.Receptionists.AddAsync(receptionist);
                id = receptionist.Id;
            }
            else
            {
                var pharmacist = new ClsPharmacist { UserId = user.Id, Person = person, Salary = salary };
                await _uow.Pharmacists.AddAsync(pharmacist);
                id = pharmacist.Id;
            }

            await SaveAsync();
            await transaction.CommitAsync();
            return await GetAsync(id);
        }

        // ADM-04
        public async Task<StaffDetailDto> UpdateAsync(Guid id, UpdateStaffRequest req)
        {
            var staff = await _uow.Staff.GetForUpdateAsync(id) ?? throw NotFound();

            var email = req.Email.Trim();
            var owner = await _users.FindByEmailAsync(email);
            if (owner is not null && owner.Id != staff.User.Id)
                throw EmailTaken();

            var nationalId = Clean(req.NationalId);
            var passport = Clean(req.PassportNumber);
            if (await _uow.Persons.FindOtherByIdentityAsync(nationalId, passport, staff.Person.Id) is not null)
                throw IdentityTaken();

            if (staff is ClsDoctor doctor)
            {
                await CheckDoctorFieldsAsync(req);

                // A shorter or longer appointment would no longer line up with the bookings already made.
                var minutes = req.AppointmentDurationMinutes!.Value;
                if (minutes != doctor.AppointmentDurationMinutes)
                    await RefuseIfBookedAsync(doctor.Id, "Doctor has appointments",
                        "This doctor has upcoming appointments, so the appointment length can't change. Cancel or move them first.");

                doctor.DepartmentId = req.DepartmentId!.Value;
                doctor.AppointmentDurationMinutes = minutes;
            }

            staff.Salary = req.Salary!.Value;
            CopyPersonFields(staff.Person, req, nationalId, passport);
            await _uow.Persons.ReplacePhoneNumbersAsync(staff.Person, req.PhoneNumbers.Select(n => n.Trim()));

            // UserManager saves at once, so the email change and the rest are kept together in one transaction.
            await using var transaction = await _uow.BeginTransactionAsync();
            await SaveAsync();
            if (!string.Equals(staff.User.Email, email, StringComparison.OrdinalIgnoreCase))
            {
                Check(await _users.SetEmailAsync(staff.User, email), "email");
                Check(await _users.SetUserNameAsync(staff.User, email), "email"); // the login name is the email
            }
            await transaction.CommitAsync();

            return await GetAsync(id);
        }

        // ADM-05: a deactivated account is locked out, so it can't log in. Its records stay.
        public async Task DeactivateAsync(Guid id)
        {
            var staff = await _uow.Staff.GetForUpdateAsync(id) ?? throw NotFound();

            if (staff is ClsDoctor doctor)
                await RefuseIfBookedAsync(doctor.Id, "Doctor has appointments",
                    "This doctor has upcoming appointments. Cancel or move them first, then deactivate the account.");

            if (!staff.User.LockoutEnabled)
                Check(await _users.SetLockoutEnabledAsync(staff.User, true), "id");
            Check(await _users.SetLockoutEndDateAsync(staff.User, DateTimeOffset.MaxValue), "id");
        }

        public async Task ActivateAsync(Guid id)
        {
            var staff = await _uow.Staff.GetForUpdateAsync(id) ?? throw NotFound();

            if (staff.User.LockoutEnabled) // without lockout the account is already active
                Check(await _users.SetLockoutEndDateAsync(staff.User, null), "id");
        }

        // ADM-06: the admin sets a new password without knowing the old one.
        public async Task ResetPasswordAsync(Guid id, ResetStaffPasswordRequest req)
        {
            var staff = await _uow.Staff.GetForUpdateAsync(id) ?? throw NotFound();

            var token = await _users.GeneratePasswordResetTokenAsync(staff.User);
            Check(await _users.ResetPasswordAsync(staff.User, token, req.NewPassword), "newPassword"); // also checks the password rules
        }

        // A doctor needs a department that exists and an appointment length.
        private async Task CheckDoctorFieldsAsync(UpdateStaffRequest req)
        {
            if (req.DepartmentId is not Guid departmentId || await _uow.Departments.GetByIdAsync(departmentId) is null)
                throw AppException.Invalid("departmentId", new[] { "Choose a department." });
            if (req.AppointmentDurationMinutes is null)
                throw AppException.Invalid("appointmentDurationMinutes", new[] { "Enter the appointment length in minutes." });
        }

        // The same answer as a refused working-hours change (ADM-10): 409 with the list of upcoming appointments.
        private async Task RefuseIfBookedAsync(Guid doctorId, string title, string detail)
        {
            var upcoming = (await _uow.Appointments.ListAsync(new AppointmentFilter { DoctorId = doctorId, FromUtc = DateTime.UtcNow }))
                .Where(a => a.Status is EnAppointmentStatus.Booked or EnAppointmentStatus.CheckedIn)
                .ToList();

            if (upcoming.Count > 0)
                throw new AppException(StatusCodes.Status409Conflict, title, detail)
                {
                    Extensions = new Dictionary<string, object?> { ["appointments"] = upcoming },
                };
        }

        private static void CopyPersonFields(ClsPerson person, PersonFieldsDto req, string? nationalId, string? passport)
        {
            person.FirstName = req.FirstName.Trim();
            person.LastName = req.LastName.Trim();
            person.NationalId = nationalId;
            person.PassportNumber = passport;
            person.Gender = req.Gender!.Value;           // [Required] already made sure these have values
            person.DateOfBirth = req.DateOfBirth!.Value;
            person.Country = req.Country!.Value;
            person.Governorate = req.Governorate;
        }

        private async Task SaveAsync()
        {
            try
            {
                await _uow.SaveChangesAsync();
            }
            catch (DbUpdateException ex) when (ex.IsUniqueViolation())
            {
                throw IdentityTaken(); // someone registered the same ID a moment earlier
            }
        }

        private static void Check(IdentityResult result, string field)
        {
            if (!result.Succeeded)
                throw AppException.Invalid(field, result.Errors.Select(e => e.Description));
        }

        private static AppException NotFound() => AppException.NotFound("Staff member not found");

        private static AppException EmailTaken() =>
            AppException.Conflict("Email already registered", "This email already has an account.");

        private static AppException IdentityTaken() =>
            AppException.Conflict("ID already registered", "This national ID or passport number is already registered.");

        // Blank text counts as "not given".
        private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
