using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;

namespace HHMS.Api.Services
{
    public class DepartmentService
    {
        private readonly IUnitOfWork _uow;

        public DepartmentService(IUnitOfWork uow)
        {
            _uow = uow;
        }

        public Task<List<DepartmentDto>> ListAsync() => _uow.Departments.ListAsync();
    }
}
