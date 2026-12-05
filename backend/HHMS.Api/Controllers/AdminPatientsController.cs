using HHMS.Api.DTOs;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    [ApiController]
    [Route("api/v1/admin/patients")]
    [Authorize(Roles = Roles.Admin)]
    public class AdminPatientsController : ControllerBase
    {
        private readonly PatientService _patients;

        public AdminPatientsController(PatientService patients)
        {
            _patients = patients;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<AdminPatientRowDto>>> List([FromQuery] AdminPatientQuery query) =>
            await _patients.SearchForAdminAsync(query);

        [HttpGet("{id:guid}")]
        public async Task<ActionResult<AdminPatientDetailDto>> Get(Guid id) =>
            await _patients.GetForAdminAsync(id);

        [HttpPut("{id:guid}")]
        public async Task<ActionResult<AdminPatientDetailDto>> Update(Guid id, AdminUpdatePatientRequest req) =>
            await _patients.UpdateForAdminAsync(id, req);

        [HttpPost("{id:guid}/deactivate")]
        public async Task<IActionResult> Deactivate(Guid id)
        {
            await _patients.DeactivateAccountAsync(id);
            return NoContent();
        }

        [HttpPost("{id:guid}/activate")]
        public async Task<IActionResult> Activate(Guid id)
        {
            await _patients.ActivateAccountAsync(id);
            return NoContent();
        }
    }
}
