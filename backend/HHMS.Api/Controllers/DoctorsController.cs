using HHMS.Api.DTOs;
using HHMS.Api.Models;
using HHMS.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HHMS.Api.Controllers
{
    [ApiController]
    [Route("api/v1/doctors")]
    [Authorize]
    public class DoctorsController : ControllerBase
    {
        private readonly DoctorService _doctors;
        private readonly AppointmentService _appointments;

        public DoctorsController(DoctorService doctors, AppointmentService appointments)
        {
            _doctors = doctors;
            _appointments = appointments;
        }

        [HttpGet]
        public async Task<ActionResult<List<DoctorDto>>> List([FromQuery] Guid? departmentId) =>
            await _doctors.ListAsync(departmentId);

        [HttpGet("{id:guid}/availability")]
        public async Task<ActionResult<AvailabilityDto>> Availability(Guid id, [FromQuery] AvailabilityQuery query) =>
            await _doctors.GetAvailabilityAsync(id, query.Date!.Value);

        [HttpGet("me/appointments")]
        [Authorize(Roles = nameof(EnUserType.Doctor))]
        public async Task<ActionResult<List<AppointmentSummaryDto>>> MyAppointments([FromQuery] DoctorDayQuery query) =>
            await _appointments.GetDoctorAppointmentsAsync(User.RequireProfileId(), query);
    }
}
