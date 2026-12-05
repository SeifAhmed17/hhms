using HHMS.Api.Models;
using Microsoft.AspNetCore.Identity;
using static HHMS.Api.Models.EnDayOfWeek; // so a schedule reads Week(9, 14, Sunday, Monday, ...)

namespace HHMS.Api.Data
{
    /// <summary>
    /// Fills an empty database with the demo data: departments, staff accounts, doctors' working hours,
    /// medicines and one demo patient. It runs when the API starts, in Development only, and only once.
    /// Every account's password is Password1, the same as the demo logins on the frontend's login page.
    /// </summary>
    public static class DbSeeder
    {
        private const string Password = "Password1";
        private const string AdminEmail = "admin@hhms.test";

        public static async Task SeedAsync(IServiceProvider services)
        {
            // AppDbContext and UserManager live per request, so we open our own "request" (scope) here.
            using var scope = services.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var users = scope.ServiceProvider.GetRequiredService<UserManager<ClsApplicationUser>>();

            // Already seeded? Then leave the data alone.
            if (await users.FindByEmailAsync(AdminEmail) is not null)
                return;

            // All or nothing: if one part fails, nothing is saved, and the next start tries again.
            await using var transaction = await db.Database.BeginTransactionAsync();

            // ---------- Departments (a receipt copies the consultation fee at payment time) ----------
            var cardiology = new ClsDepartment { Name = "Cardiology", ConsultationFee = 450 };
            var pediatrics = new ClsDepartment { Name = "Pediatrics", ConsultationFee = 300 };
            var orthopedics = new ClsDepartment { Name = "Orthopedics", ConsultationFee = 400 };
            var generalMedicine = new ClsDepartment { Name = "General Medicine", ConsultationFee = 200 };
            db.Departments.AddRange(cardiology, pediatrics, orthopedics, generalMedicine);

            // ---------- Staff accounts ----------
            // The admin is an account only: the system keeps no person record for the admin.
            await NewUserAsync(users, AdminEmail, EnUserType.Admin);

            // Doctors: department, appointment length in minutes, salary, person, and weekly working hours.
            db.Doctors.AddRange(
                await NewDoctorAsync(users, "doctor@hhms.test", cardiology, 30, 42000,
                    NewPerson("Omar", "Farouk", EnGender.Male, new(1978, 3, 14), "27803143100114", "+20 100 555 1201"),
                    Week(9, 14, Saturday, Sunday, Monday, Tuesday, Wednesday, Thursday)),
                await NewDoctorAsync(users, "salma.nabil@hhms.test", pediatrics, 20, 38000,
                    NewPerson("Salma", "Nabil", EnGender.Female, new(1985, 7, 2), "28507023100226", "+20 100 555 1202"),
                    Week(10, 16, Saturday, Sunday, Tuesday, Wednesday, Thursday)),
                await NewDoctorAsync(users, "karim.adel@hhms.test", orthopedics, 30, 40000,
                    NewPerson("Karim", "Adel", EnGender.Male, new(1981, 11, 21), "28111213100338", "+20 100 555 1203"),
                    Week(12, 18, Saturday, Monday, Tuesday, Wednesday)),
                await NewDoctorAsync(users, "mona.said@hhms.test", generalMedicine, 15, 30000,
                    NewPerson("Mona", "Said", EnGender.Female, new(1990, 1, 9), "29001093100441", "+20 100 555 1204"),
                    // Every day until 11 pm, so the whole visit (book, check in, diagnose, prescribe) can be run at any hour.
                    Week(8, 23, Saturday, Sunday, Monday, Tuesday, Wednesday, Thursday, Friday)));

            db.Receptionists.Add(new ClsReceptionist
            {
                UserId = (await NewUserAsync(users, "reception@hhms.test", EnUserType.Receptionist)).Id,
                Person = NewPerson("Nour", "Hassan", EnGender.Female, new(1996, 5, 30), "29605303100563", "+20 100 555 1205"),
                Salary = 12000,
            });

            db.Pharmacists.Add(new ClsPharmacist
            {
                UserId = (await NewUserAsync(users, "pharmacy@hhms.test", EnUserType.Pharmacist)).Id,
                Person = NewPerson("Youssef", "Ali", EnGender.Male, new(1992, 9, 17), "29209173100675", "+20 100 555 1206"),
                Salary = 16000,
            });

            // ---------- Medicines: name, price, expiry date, stock, low-stock threshold ----------
            // Metformin and Omeprazole are below their threshold and Ibuprofen has expired,
            // so the low-stock and expiry rules can be seen on the pharmacy screens.
            db.Medicines.AddRange(
                NewMedicine("Paracetamol 500 mg", 25, new(2027, 12, 31), 400, 50),
                NewMedicine("Amoxicillin 500 mg", 68, new(2027, 6, 30), 120, 30),
                NewMedicine("Metformin 850 mg", 42, new(2028, 1, 31), 18, 25),
                NewMedicine("Atorvastatin 20 mg", 110, new(2027, 9, 30), 75, 20),
                NewMedicine("Ibuprofen 400 mg", 30, new(2026, 8, 31), 60, 30),
                NewMedicine("Omeprazole 20 mg", 55, new(2027, 11, 30), 8, 20),
                NewMedicine("Salbutamol inhaler", 95, new(2027, 4, 30), 34, 10),
                NewMedicine("Amlodipine 5 mg", 38, new(2028, 3, 31), 210, 40));

            // ---------- One demo patient with an account and a medical background ----------
            // Other patients sign up themselves, or reception registers them as walk-ins.
            db.Patients.Add(new ClsPatient
            {
                UserId = (await NewUserAsync(users, "patient@hhms.test", EnUserType.Patient)).Id,
                Person = NewPerson("Ahmed", "Hassan", EnGender.Male, new(1988, 4, 12), "28804123100772", "+20 100 555 1207"),
                BloodType = EnBloodType.OPositive,
                Allergies = "Penicillin",
                ChronicDiseases = "Type 2 diabetes",
                PastSurgeries = "Appendectomy (2012)",
                FamilyHistory = "Father: hypertension",
            });

            await db.SaveChangesAsync();
            await transaction.CommitAsync();
        }

        // A login account, created through Identity exactly like a sign-up (password rules and hashing included).
        private static async Task<ClsApplicationUser> NewUserAsync(UserManager<ClsApplicationUser> users, string email, EnUserType type)
        {
            var user = new ClsApplicationUser { UserName = email, Email = email, UserType = type };
            var created = await users.CreateAsync(user, Password);
            if (!created.Succeeded)
                throw new InvalidOperationException($"Seeding {email} failed: " + string.Join(" ", created.Errors.Select(e => e.Description)));
            return user;
        }

        private static async Task<ClsDoctor> NewDoctorAsync(UserManager<ClsApplicationUser> users, string email,
            ClsDepartment department, int appointmentMinutes, decimal salary, ClsPerson person, List<ClsDoctorSchedule> week) =>
            new ClsDoctor
            {
                UserId = (await NewUserAsync(users, email, EnUserType.Doctor)).Id,
                Person = person,
                Department = department,
                AppointmentDurationMinutes = appointmentMinutes,
                Salary = salary,
                DoctorSchedules = week,
            };

        // Everyone in the demo lives in Hurghada (Red Sea governorate).
        private static ClsPerson NewPerson(string firstName, string lastName, EnGender gender, DateOnly dateOfBirth,
            string nationalId, string phone) =>
            new ClsPerson
            {
                FirstName = firstName,
                LastName = lastName,
                Gender = gender,
                DateOfBirth = dateOfBirth,
                NationalId = nationalId,
                Country = EnCountry.Egypt,
                Governorate = EnGovernorate.RedSea,
                PhoneNumbers = { new ClsPhoneNumber { Number = phone } },
            };

        private static ClsMedicine NewMedicine(string name, decimal price, DateOnly expiryDate, int quantity, int lowStockThreshold) =>
            new ClsMedicine
            {
                Name = name,
                Price = price,
                ExpiryDate = expiryDate,
                Quantity = quantity,
                LowStockThreshold = lowStockThreshold,
            };

        // The same hours on each listed day: one schedule row per working day.
        private static List<ClsDoctorSchedule> Week(int startHour, int endHour, params EnDayOfWeek[] days) =>
            days.Select(day => new ClsDoctorSchedule
            {
                DayOfWeek = day,
                StartTime = new TimeOnly(startHour, 0),
                EndTime = new TimeOnly(endHour, 0),
            }).ToList();
    }
}
