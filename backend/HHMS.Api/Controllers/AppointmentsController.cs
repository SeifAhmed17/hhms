using HHMS.Api.DTOs;
using HHMS.Api.Models;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    [ApiController]
    [Route("api/v1/appointments")]
    [Authorize]
    public class AppointmentsController : ControllerBase
    {
        private const string Patient = nameof(EnUserType.Patient);
        private const string Doctor = nameof(EnUserType.Doctor);
        private const string Receptionist = nameof(EnUserType.Receptionist);
        private const string Admin = nameof(EnUserType.Admin);

        private readonly AppointmentService _appointments;

        public AppointmentsController(AppointmentService appointments)
        {
            _appointments = appointments;
        }

        [HttpPost]
        [Authorize(Roles = Patient + "," + Receptionist)]
        public async Task<ActionResult<AppointmentSummaryDto>> Book(CreateAppointmentRequest req)
        {
            Guid patientId;
            if (User.IsInRole(Patient))
                patientId = User.RequireProfileId();
            else
                patientId = req.PatientId ?? throw AppException.Invalid("patientId", new[] { "Choose a patient." });

            var appointment = await _appointments.BookAsync(patientId, req);
            return CreatedAtAction(nameof(GetById), new { id = appointment.Id }, appointment);
        }

        [HttpGet("mine")]
        [Authorize(Roles = Patient)]
        public async Task<ActionResult<PagedResult<AppointmentSummaryDto>>> Mine([FromQuery] MyAppointmentsQuery query) =>
            await _appointments.GetMineAsync(User.RequireProfileId(), query);

        [HttpGet]
        [Authorize(Roles = Receptionist + "," + Admin)]
        public async Task<ActionResult<PagedResult<AppointmentSummaryDto>>> Search([FromQuery] AppointmentSearchQuery query) =>
            await _appointments.SearchAsync(query);

        [HttpGet("{id:guid}")]
        [Authorize(Roles = Patient + "," + Doctor + "," + Receptionist + "," + Admin)]
        public async Task<ActionResult<AppointmentDetailDto>> GetById(Guid id) =>
            await _appointments.GetByIdAsync(id, User.GetRole(), User.GetProfileId());

        [HttpPost("{id:guid}/cancel")]
        [Authorize(Roles = Patient + "," + Receptionist)]
        public async Task<ActionResult<AppointmentSummaryDto>> Cancel(Guid id, CancelAppointmentRequest req)
        {
            Guid? onlyForPatientId = User.IsInRole(Patient) ? User.RequireProfileId() : null;
            return await _appointments.CancelAsync(id, req, onlyForPatientId);
        }

        [HttpPost("{id:guid}/check-in")]
        [Authorize(Roles = Receptionist)]
        public async Task<ActionResult<AppointmentSummaryDto>> CheckIn(Guid id, CheckInRequest req) =>
            await _appointments.CheckInAsync(id, req);
    }
}
