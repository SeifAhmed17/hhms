using HHMS.Api.DTOs;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    /// <summary>The admin's staff screens: doctors, receptionists and pharmacists (ADM-01 to ADM-06).</summary>
    [ApiController]
    [Route("api/v1/admin/staff")]
    [Authorize(Roles = Roles.Admin)]
    public class StaffController : ControllerBase
    {
        private readonly StaffService _staff;

        public StaffController(StaffService staff)
        {
            _staff = staff;
        }

        [HttpGet]
        public async Task<ActionResult<PagedResult<StaffRowDto>>> List([FromQuery] StaffQuery query) =>
            await _staff.ListAsync(query);

        [HttpGet("{id:guid}")]
        public async Task<ActionResult<StaffDetailDto>> Get(Guid id) =>
            await _staff.GetAsync(id);

        [HttpPost]
        public async Task<ActionResult<StaffDetailDto>> Create(CreateStaffRequest req)
        {
            var staff = await _staff.CreateAsync(req);
            return CreatedAtAction(nameof(Get), new { id = staff.Id }, staff);
        }

        [HttpPut("{id:guid}")]
        public async Task<ActionResult<StaffDetailDto>> Update(Guid id, UpdateStaffRequest req) =>
            await _staff.UpdateAsync(id, req);

        [HttpPost("{id:guid}/deactivate")]
        public async Task<IActionResult> Deactivate(Guid id)
        {
            await _staff.DeactivateAsync(id);
            return NoContent();
        }

        [HttpPost("{id:guid}/activate")]
        public async Task<IActionResult> Activate(Guid id)
        {
            await _staff.ActivateAsync(id);
            return NoContent();
        }

        [HttpPost("{id:guid}/reset-password")]
        public async Task<IActionResult> ResetPassword(Guid id, ResetStaffPasswordRequest req)
        {
            await _staff.ResetPasswordAsync(id, req);
            return NoContent();
        }
    }
}
