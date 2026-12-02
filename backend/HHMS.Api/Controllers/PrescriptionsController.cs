using System.Security.Claims;
using HHMS.Api.DTOs;
using HHMS.Api.Models;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    [ApiController]
    [Route("api/v1")]
    public class PrescriptionsController : ControllerBase
    {
        private readonly PrescriptionService _prescriptions;

        public PrescriptionsController(PrescriptionService prescriptions)
        {
            _prescriptions = prescriptions;
        }

        // POST /api/v1/appointments/{id}/prescription
        [HttpPost("appointments/{id:guid}/prescription")]
        [Authorize(Roles = nameof(EnUserType.Doctor))]
        public async Task<ActionResult<PrescriptionDto>> Create(Guid id, CreatePrescriptionRequest req)
        {
            var doctorId = RequireProfileId();
            var created = await _prescriptions.CreateAsync(id, doctorId, req);
            return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
        }

        // PUT /api/v1/prescriptions/{id}
        [HttpPut("prescriptions/{id:guid}")]
        [Authorize(Roles = nameof(EnUserType.Doctor))]
        public async Task<ActionResult<PrescriptionDto>> Update(Guid id, UpdatePrescriptionRequest req)
        {
            var doctorId = RequireProfileId();
            return await _prescriptions.UpdateAsync(id, doctorId, req);
        }

        // GET /api/v1/prescriptions/mine?page=&pageSize=
        [HttpGet("prescriptions/mine")]
        [Authorize(Roles = nameof(EnUserType.Patient))]
        public async Task<ActionResult<PagedResult<PrescriptionDto>>> GetMine(
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20)
        {
            var patientId = RequireProfileId();
            return await _prescriptions.GetMineAsync(patientId, page, pageSize);
        }

        // GET /api/v1/prescriptions/{id}
        [HttpGet("prescriptions/{id:guid}")]
        [Authorize(Roles = $"{nameof(EnUserType.Patient)},{nameof(EnUserType.Doctor)},{nameof(EnUserType.Pharmacist)},{nameof(EnUserType.Admin)}")]
        public async Task<ActionResult<PrescriptionDto>> GetById(Guid id) =>
            await _prescriptions.GetByIdAsync(id, GetCallerRole(), User.GetProfileId());

        // GET /api/v1/prescriptions?status=Pending&search=&page=&pageSize=
        [HttpGet("prescriptions")]
        [Authorize(Roles = $"{nameof(EnUserType.Pharmacist)},{nameof(EnUserType.Admin)}")]
        public async Task<ActionResult<PagedResult<PrescriptionDto>>> GetQueue(
            [FromQuery] EnPrescriptionStatus? status,
            [FromQuery] string? search,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 20) =>
            await _prescriptions.GetQueueAsync(status, search, GetCallerRole(), page, pageSize);

        // POST /api/v1/prescriptions/{id}/dispense
        [HttpPost("prescriptions/{id:guid}/dispense")]
        [Authorize(Roles = nameof(EnUserType.Pharmacist))]
        public async Task<ActionResult<DispensePrescriptionResponse>> Dispense(Guid id, DispensePrescriptionRequest req)
        {
            var pharmacistId = RequireProfileId();
            return await _prescriptions.DispenseAsync(id, pharmacistId, req);
        }

        private Guid RequireProfileId() =>
            User.GetProfileId()
            ?? throw AppException.Unauthorized("Unauthorized", "Missing profile identifier in token.");

        private EnUserType GetCallerRole()
        {
            var roleValue = User.FindFirstValue("role") ?? User.FindFirstValue(ClaimTypes.Role);
            if (!Enum.TryParse<EnUserType>(roleValue, out var role))
                throw AppException.Unauthorized("Unauthorized", "Missing or invalid role in token.");
            return role;
        }
    }
}
