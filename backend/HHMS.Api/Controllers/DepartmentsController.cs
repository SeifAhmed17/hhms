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

        [HttpPost]
        [Authorize(Roles = Roles.Admin)]
        public async Task<ActionResult<DepartmentDto>> Create(SaveDepartmentRequest req) =>
            StatusCode(StatusCodes.Status201Created, await _departments.CreateAsync(req));

        [HttpPut("{id:guid}")]
        [Authorize(Roles = Roles.Admin)]
        public async Task<ActionResult<DepartmentDto>> Update(Guid id, SaveDepartmentRequest req) =>
            await _departments.UpdateAsync(id, req);

        [HttpDelete("{id:guid}")]
        [Authorize(Roles = Roles.Admin)]
        public async Task<IActionResult> Delete(Guid id)
        {
            await _departments.DeleteAsync(id);
            return NoContent();
        }
    }
}
