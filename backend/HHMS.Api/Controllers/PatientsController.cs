using HHMS.Api.DTOs;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    [ApiController]
    [Route("api/v1/patients")]
    [Authorize]
    public class PatientsController : ControllerBase
    {
        private readonly PatientService _patients;

        public PatientsController(PatientService patients)
        {
            _patients = patients;
        }

        [HttpPost]
        [Authorize(Roles = Roles.Receptionist)]
        public async Task<ActionResult<ContactPatientDto>> RegisterWalkIn(PersonFieldsDto req)
        {
            var patient = await _patients.RegisterWalkInAsync(req);
            return CreatedAtAction(nameof(GetById), new { id = patient.Id }, patient);
        }

        [HttpGet]
        [Authorize(Roles = Roles.Receptionist + "," + Roles.Admin)]
        public async Task<ActionResult<PagedResult<ContactPatientDto>>> Search([FromQuery] PatientSearchQuery query) =>
            await _patients.SearchAsync(query);

        [HttpGet("me")]
        [Authorize(Roles = Roles.Patient)]
        public async Task<ActionResult<PatientProfileDto>> GetMe() =>
            await _patients.GetMyProfileAsync(User.RequireProfileId());

        [HttpPut("me")]
        [Authorize(Roles = Roles.Patient)]
        public async Task<ActionResult<PatientProfileDto>> UpdateMe(UpdateMyProfileRequest req) =>
            await _patients.UpdateMyProfileAsync(User.RequireProfileId(), req);

        [HttpGet("me/medical-history")]
        [Authorize(Roles = Roles.Patient)]
        public async Task<ActionResult<MedicalHistoryDto>> MyMedicalHistory() =>
            await _patients.GetMyMedicalHistoryAsync(User.RequireProfileId());

        [HttpGet("{id:guid}")]
        [Authorize(Roles = Roles.Receptionist + "," + Roles.Admin)]
        public async Task<ActionResult<ContactPatientDto>> GetById(Guid id) =>
            await _patients.GetByIdAsync(id);

        [HttpPut("{id:guid}")]
        [Authorize(Roles = Roles.Receptionist)]
        public async Task<ActionResult<ContactPatientDto>> Update(Guid id, UpdatePatientRequest req) =>
            await _patients.UpdateAsync(id, req);

        [HttpGet("{id:guid}/medical-history")]
        [Authorize(Roles = Roles.Doctor + "," + Roles.Admin)]
        public async Task<ActionResult<MedicalHistoryDto>> MedicalHistory(Guid id) =>
            await _patients.GetMedicalHistoryAsync(id, User.GetRole(), User.GetProfileId());

        [HttpPut("{id:guid}/background")]
        [Authorize(Roles = Roles.Doctor)]
        public async Task<ActionResult<MedicalBackgroundDto>> UpdateBackground(Guid id, UpdateBackgroundRequest req) =>
            await _patients.UpdateBackgroundAsync(id, User.RequireProfileId(), req);
    }
}
