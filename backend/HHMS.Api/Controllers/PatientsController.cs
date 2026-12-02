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

        [HttpGet("{id:guid}")]
        [Authorize(Roles = Roles.Receptionist + "," + Roles.Admin)]
        public async Task<ActionResult<ContactPatientDto>> GetById(Guid id) =>
            await _patients.GetByIdAsync(id);

        [HttpPut("{id:guid}")]
        [Authorize(Roles = Roles.Receptionist)]
        public async Task<ActionResult<ContactPatientDto>> Update(Guid id, UpdatePatientRequest req) =>
            await _patients.UpdateAsync(id, req);
    }
}
