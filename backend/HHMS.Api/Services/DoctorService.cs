using HHMS.Api.Data.Repositories;
using HHMS.Api.DTOs;
using HHMS.Api.Models;

namespace HHMS.Api.Services
{
    public class DoctorService
    {
        private readonly IUnitOfWork _uow;

        public DoctorService(IUnitOfWork uow)
        {
            _uow = uow;
        }

        public Task<List<DoctorDto>> ListAsync(Guid? departmentId) =>
            _uow.Doctors.ListActiveAsync(departmentId, DateTimeOffset.UtcNow);

        public async Task<AvailabilityDto> GetAvailabilityAsync(Guid doctorId, DateOnly date)
        {
            var doctor = await _uow.Doctors.GetWithScheduleAsync(doctorId)
                ?? throw AppException.NotFound("Doctor not found");
            return await BuildAvailabilityAsync(doctor, date);
        }

        public async Task<AvailabilityDto> BuildAvailabilityAsync(ClsDoctor doctor, DateOnly date)
        {
            var minutes = doctor.AppointmentDurationMinutes;
            var slots = new List<SlotDto>();

            var day = Enum.Parse<EnDayOfWeek>(date.DayOfWeek.ToString());
            var schedule = doctor.DoctorSchedules.FirstOrDefault(s => s.DayOfWeek == day);
            if (schedule is null || minutes <= 0 || !IsActive(doctor.User))
                return new AvailabilityDto(date, minutes, slots);

            var length = TimeSpan.FromMinutes(minutes);
            var (dayStartUtc, dayEndUtc) = HospitalClock.DaysToUtcRange(date, date);
            var booked = await _uow.Appointments.GetBookedStartsAsync(doctor.Id, dayStartUtc - length, dayEndUtc);
            var now = DateTime.UtcNow;

            for (var time = schedule.StartTime.ToTimeSpan(); time + length <= schedule.EndTime.ToTimeSpan(); time += length)
            {
                if (!HospitalClock.IsValidLocalTime(date, time))
                    continue;

                var start = HospitalClock.ToUtc(date, time);
                var end = start + length;
                var taken = booked.Any(b => b < end && b + length > start);
                slots.Add(new SlotDto(start, !taken && start > now));
            }

            return new AvailabilityDto(date, minutes, slots);
        }

        public static bool IsActive(ClsApplicationUser user) =>
            !(user.LockoutEnabled && user.LockoutEnd is DateTimeOffset end && end > DateTimeOffset.UtcNow);
    }
}
