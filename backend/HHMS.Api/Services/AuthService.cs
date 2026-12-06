using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using Microsoft.AspNetCore.Identity;

namespace HHMS.Api.Services
{
    /// <summary>
    /// The rules of sign-up, login and password change (SRS AUTH-01 to AUTH-09).
    /// Accounts are stored by ASP.NET Core Identity (UserManager); persons and patients through the Unit of Work.
    /// </summary>
    public class AuthService
    {
        private readonly IUnitOfWork _uow;
        private readonly UserManager<ClsApplicationUser> _users;
        private readonly TokenService _tokens;

        public AuthService(IUnitOfWork uow, UserManager<ClsApplicationUser> users, TokenService tokens)
        {
            _uow = uow;
            _users = users;
            _tokens = tokens;
        }

        // AUTH-01, AUTH-02, AUTH-03
        public async Task RegisterAsync(RegisterRequest req)
        {
            if (await _users.FindByEmailAsync(req.Email) is not null)
                throw AppException.Conflict("Email already registered", "This email already has an account. Please log in.");

            var nationalId = Clean(req.NationalId);
            var passport = Clean(req.PassportNumber);

            // Is this person already known to the hospital (for example a walk-in patient)?
            ClsPatient? walkIn = null;
            var person = await _uow.Persons.FindByIdentityAsync(nationalId, passport);
            if (person is not null)
            {
                walkIn = await _uow.Patients.GetByPersonIdAsync(person.Id);
                if (walkIn is null)
                    throw AppException.Conflict("ID already registered", "This national ID or passport number is already registered. Please contact reception.");
                if (walkIn.UserId is not null)
                    throw AppException.Conflict("ID already has an account", "This national ID or passport number already has an account. Please log in.");
            }

            // Account, person and patient are saved together: if one part fails, nothing is saved.
            await using var transaction = await _uow.BeginTransactionAsync();

            var user = new ClsApplicationUser { UserName = req.Email, Email = req.Email, UserType = EnUserType.Patient };
            var created = await _users.CreateAsync(user, req.Password); // also checks the password rules
            if (!created.Succeeded)
                throw AppException.Invalid("password", created.Errors.Select(e => e.Description));

            if (walkIn is not null)
            {
                walkIn.UserId = user.Id; // AUTH-02: the account takes over the walk-in record, no duplicate
            }
            else
            {
                var newPerson = new ClsPerson
                {
                    FirstName = req.FirstName.Trim(),
                    LastName = req.LastName.Trim(),
                    NationalId = nationalId,
                    PassportNumber = passport,
                    Gender = req.Gender!.Value,           // [Required] already made sure these have values
                    DateOfBirth = req.DateOfBirth!.Value,
                    Country = req.Country!.Value,
                    Governorate = req.Governorate,
                };
                foreach (var number in PhoneFormatter.Normalize(req.PhoneNumbers))
                    newPerson.PhoneNumbers.Add(new ClsPhoneNumber { Number = number });

                await _uow.Persons.AddAsync(newPerson);
                await _uow.Patients.AddAsync(new ClsPatient { Person = newPerson, UserId = user.Id });
            }

            await _uow.SaveChangesAsync();
            await transaction.CommitAsync();
        }

        // AUTH-04, AUTH-05, AUTH-06
        public async Task<LoginResponse> LoginAsync(LoginRequest req)
        {
            var user = await _users.FindByEmailAsync(req.Email);

            // Same answer for a wrong email and a wrong password, so nobody can test which emails exist.
            if (user is null || !await _users.CheckPasswordAsync(user, req.Password))
                throw AppException.Unauthorized("Wrong email or password");

            // A deactivated staff account is locked out (ADM-05).
            if (await _users.IsLockedOutAsync(user))
                throw AppException.Unauthorized("Account deactivated", "This account is deactivated. Contact the hospital administration.");

            var me = await DescribeAsync(user);
            var (token, expiresAt) = _tokens.Create(user, me.Role, me.ProfileId, me.DisplayName);
            return new LoginResponse(token, expiresAt, me);
        }

        public async Task<AuthUserDto> GetMeAsync(Guid userId)
        {
            var user = await _users.FindByIdAsync(userId.ToString())
                ?? throw AppException.Unauthorized("Not logged in");
            return await DescribeAsync(user);
        }

        // AUTH-07 (only patients reach this; the controller blocks staff, AUTH-08)
        public async Task ChangePasswordAsync(Guid userId, ChangePasswordRequest req)
        {
            var user = await _users.FindByIdAsync(userId.ToString())
                ?? throw AppException.Unauthorized("Not logged in");

            var changed = await _users.ChangePasswordAsync(user, req.CurrentPassword, req.NewPassword);
            if (!changed.Succeeded)
            {
                var wrongCurrent = changed.Errors.Any(e => e.Code == "PasswordMismatch");
                throw AppException.Invalid(wrongCurrent ? "currentPassword" : "newPassword", changed.Errors.Select(e => e.Description));
            }
        }

        // Role, display name and profile record of an account.
        private async Task<AuthUserDto> DescribeAsync(ClsApplicationUser user)
        {
            Guid? profileId = null;
            var name = "Administrator"; // the admin has no person record

            switch (user.UserType)
            {
                case EnUserType.Patient:
                    var patient = await _uow.Patients.GetByUserIdWithPersonAsync(user.Id);
                    if (patient is not null) { profileId = patient.Id; name = FullName(patient.Person); }
                    break;
                case EnUserType.Doctor:
                    var doctor = await _uow.Doctors.GetByUserIdWithPersonAsync(user.Id);
                    if (doctor is not null) { profileId = doctor.Id; name = "Dr. " + FullName(doctor.Person); }
                    break;
                case EnUserType.Receptionist:
                    var receptionist = await _uow.Receptionists.GetByUserIdWithPersonAsync(user.Id);
                    if (receptionist is not null) { profileId = receptionist.Id; name = FullName(receptionist.Person); }
                    break;
                case EnUserType.Pharmacist:
                    var pharmacist = await _uow.Pharmacists.GetByUserIdWithPersonAsync(user.Id);
                    if (pharmacist is not null) { profileId = pharmacist.Id; name = FullName(pharmacist.Person); }
                    break;
            }

            return new AuthUserDto(user.Id, user.Email ?? "", user.UserType.ToString(), name, profileId);
        }

        private static string FullName(ClsPerson person) => $"{person.FirstName} {person.LastName}";

        // Blank text counts as "not given".
        private static string? Clean(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
    }
}
