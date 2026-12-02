using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace HHMS.Api.Services
{
    public static class DbUpdateExceptionExtensions
    {
        public static bool IsUniqueViolation(this DbUpdateException ex) =>
            ex.InnerException is SqlException { Number: 2601 or 2627 };
    }
}
