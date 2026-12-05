using System.Globalization;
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

        public async Task<List<ScheduleDayDto>> GetScheduleAsync(Guid doctorId)
        {
            if (!await _uow.Doctors.ExistsAsync(doctorId))
                throw AppException.NotFound("Doctor not found");

            var days = await _uow.Doctors.GetScheduleAsync(doctorId);
            return days.Select(d => ToDto(d.DayOfWeek, d.StartTime, d.EndTime)).ToList();
        }

        public async Task<List<ScheduleDayDto>> ReplaceScheduleAsync(Guid doctorId, List<ScheduleDayDto> week)
        {
            var newWeek = ParseWeek(week);

            var doctor = await _uow.Doctors.GetWithScheduleForUpdateAsync(doctorId)
                ?? throw AppException.NotFound("Doctor not found");

            var conflicts = await FindConflictsAsync(doctor, newWeek);
            if (conflicts.Count > 0)
                throw new AppException(StatusCodes.Status409Conflict, "Appointments outside the new hours",
                    "Some booked appointments fall outside the new working hours. Cancel or move them first.")
                {
                    Extensions = new Dictionary<string, object?> { ["appointments"] = conflicts },
                };

            foreach (var old in doctor.DoctorSchedules.Where(s => !newWeek.ContainsKey(s.DayOfWeek)).ToList())
                _uow.Doctors.RemoveScheduleDay(old);

            foreach (var (day, hours) in newWeek)
            {
                var existing = doctor.DoctorSchedules.FirstOrDefault(s => s.DayOfWeek == day);
                if (existing is null)
                {
                    await _uow.Doctors.AddScheduleDayAsync(new ClsDoctorSchedule
                    {
                        DoctorId = doctor.Id,
                        DayOfWeek = day,
                        StartTime = hours.Start,
                        EndTime = hours.End,
                    });
                }
                else
                {
                    existing.StartTime = hours.Start;
                    existing.EndTime = hours.End;
                }
            }

            await _uow.SaveChangesAsync();

            return newWeek.OrderBy(d => d.Key).Select(d => ToDto(d.Key, d.Value.Start, d.Value.End)).ToList();
        }

        private async Task<List<AppointmentSummaryDto>> FindConflictsAsync(ClsDoctor doctor, Dictionary<EnDayOfWeek, (TimeOnly Start, TimeOnly End)> newWeek)
        {
            var upcoming = await _uow.Appointments.ListAsync(new AppointmentFilter { DoctorId = doctor.Id, FromUtc = DateTime.UtcNow });
            var length = TimeSpan.FromMinutes(doctor.AppointmentDurationMinutes);

            return upcoming
                .Where(a => a.Status != EnAppointmentStatus.Cancelled)
                .Where(a =>
                {
                    var local = HospitalClock.LocalDateTime(a.AppointmentDateTime);
                    var day = Enum.Parse<EnDayOfWeek>(local.DayOfWeek.ToString());
                    if (!newWeek.TryGetValue(day, out var hours))
                        return true;
                    var start = local.TimeOfDay;
                    return start < hours.Start.ToTimeSpan() || start + length > hours.End.ToTimeSpan();
                })
                .ToList();
        }

        private static Dictionary<EnDayOfWeek, (TimeOnly Start, TimeOnly End)> ParseWeek(List<ScheduleDayDto> week)
        {
            var result = new Dictionary<EnDayOfWeek, (TimeOnly Start, TimeOnly End)>();
            foreach (var entry in week)
            {
                var day = entry.DayOfWeek!.Value;
                if (result.ContainsKey(day))
                    throw AppException.Invalid("dayOfWeek", new[] { $"{day} appears more than once." });

                var start = TimeOnly.ParseExact(entry.StartTime, "HH:mm", CultureInfo.InvariantCulture);
                var end = TimeOnly.ParseExact(entry.EndTime, "HH:mm", CultureInfo.InvariantCulture);
                if (end <= start)
                    throw AppException.Invalid("endTime", new[] { $"On {day} the end time must be after the start time." });

                result[day] = (start, end);
            }
            return result;
        }

        private static ScheduleDayDto ToDto(EnDayOfWeek day, TimeOnly start, TimeOnly end) => new()
        {
            DayOfWeek = day,
            StartTime = start.ToString("HH:mm", CultureInfo.InvariantCulture),
            EndTime = end.ToString("HH:mm", CultureInfo.InvariantCulture),
        };

        public static bool IsActive(ClsApplicationUser user) =>
            !(user.LockoutEnabled && user.LockoutEnd is DateTimeOffset end && end > DateTimeOffset.UtcNow);
    }
}
