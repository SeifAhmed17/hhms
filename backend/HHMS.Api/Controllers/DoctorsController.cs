using HHMS.Api.DTOs;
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

        [HttpGet("{id:guid}/schedule")]
        public async Task<ActionResult<List<ScheduleDayDto>>> Schedule(Guid id) =>
            await _doctors.GetScheduleAsync(id);

        [HttpPut("{id:guid}/schedule")]
        [Authorize(Roles = Roles.Admin)]
        public async Task<ActionResult<List<ScheduleDayDto>>> ReplaceSchedule(Guid id, List<ScheduleDayDto> week) =>
            await _doctors.ReplaceScheduleAsync(id, week);

        [HttpGet("me/appointments")]
        [Authorize(Roles = Roles.Doctor)]
        public async Task<ActionResult<List<AppointmentSummaryDto>>> MyAppointments([FromQuery] DoctorDayQuery query) =>
            await _appointments.GetDoctorAppointmentsAsync(User.RequireProfileId(), query);
    }
}
