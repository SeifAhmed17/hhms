using HHMS.Api.DTOs;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    [ApiController]
    [Route("api/v1/departments")]
    [Authorize]
    public class DepartmentsController : ControllerBase
    {
        private readonly DepartmentService _departments;

        public DepartmentsController(DepartmentService departments)
        {
            _departments = departments;
        }

        [HttpGet]
        public async Task<ActionResult<List<DepartmentDto>>> List() =>
            await _departments.ListAsync();
    }
}
