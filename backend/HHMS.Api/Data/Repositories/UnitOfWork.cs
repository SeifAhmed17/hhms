using Microsoft.EntityFrameworkCore.Storage;

namespace HHMS.Api.Data.Repositories
{
    /// <summary>
    /// One place for all repositories of a request, sharing one database connection.
    /// Services change data through the repositories, then call SaveChangesAsync once.
    /// Add a property here for every new repository.
    /// </summary>
    public interface IUnitOfWork
    {
        IPersonRepository Persons { get; }
        IPatientRepository Patients { get; }
        IDoctorRepository Doctors { get; }
        IReceptionistRepository Receptionists { get; }
        IPharmacistRepository Pharmacists { get; }
        IStaffRepository Staff { get; } // doctors, receptionists and pharmacists together
        IDepartmentRepository Departments { get; }
        IAppointmentRepository Appointments { get; }
        IReceiptRepository Receipts { get; }
        IMedicineRepository Medicines { get; }
        IPrescriptionRepository Prescriptions { get; }

        /// <summary>Writes every pending change to the database.</summary>
        Task<int> SaveChangesAsync();

        /// <summary>Starts a transaction: either everything after it is saved, or nothing is.</summary>
        Task<IDbContextTransaction> BeginTransactionAsync();
    }

    public class UnitOfWork : IUnitOfWork
    {
        private readonly AppDbContext _db;

        public UnitOfWork(AppDbContext db)
        {
            _db = db;
            Persons = new PersonRepository(db);
            Patients = new PatientRepository(db);
            Doctors = new DoctorRepository(db);
            Receptionists = new ReceptionistRepository(db);
            Pharmacists = new PharmacistRepository(db);
            Staff = new StaffRepository(db);
            Departments = new DepartmentRepository(db);
            Appointments = new AppointmentRepository(db);
            Receipts = new ReceiptRepository(db);
            Medicines = new MedicineRepository(db);
            Prescriptions = new PrescriptionRepository(db);
        }

        public IPersonRepository Persons { get; }
        public IPatientRepository Patients { get; }
        public IDoctorRepository Doctors { get; }
        public IReceptionistRepository Receptionists { get; }
        public IPharmacistRepository Pharmacists { get; }
        public IStaffRepository Staff { get; }
        public IDepartmentRepository Departments { get; }
        public IAppointmentRepository Appointments { get; }
        public IReceiptRepository Receipts { get; }
        public IMedicineRepository Medicines { get; }
        public IPrescriptionRepository Prescriptions { get; }

        public Task<int> SaveChangesAsync() => _db.SaveChangesAsync();

        public Task<IDbContextTransaction> BeginTransactionAsync() => _db.Database.BeginTransactionAsync();
    }
}
