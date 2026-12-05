using HHMS.Api.Models;

namespace HHMS.Api.Controllers
{
    public static class Roles
    {
        public const string Patient = nameof(EnUserType.Patient);
        public const string Doctor = nameof(EnUserType.Doctor);
        public const string Receptionist = nameof(EnUserType.Receptionist);
        public const string Pharmacist = nameof(EnUserType.Pharmacist);
        public const string Admin = nameof(EnUserType.Admin);
    }
}
