namespace HHMS.Api.Services
{
    public static class HospitalClock
    {
        public static readonly TimeZoneInfo Zone =
            TimeZoneInfo.TryFindSystemTimeZoneById("Africa/Cairo", out var cairo)
                ? cairo
                : TimeZoneInfo.FindSystemTimeZoneById("Egypt Standard Time");

        public static DateOnly Today => LocalDate(DateTime.UtcNow);

        public static DateTime LocalDateTime(DateTime utc) =>
            TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc), Zone);

        public static DateOnly LocalDate(DateTime utc) => DateOnly.FromDateTime(LocalDateTime(utc));

        public static bool IsValidLocalTime(DateOnly date, TimeSpan time) => !Zone.IsInvalidTime(Local(date, time));

        public static DateTime ToUtc(DateOnly date, TimeSpan time)
        {
            var local = Local(date, time);
            if (Zone.IsInvalidTime(local))
                local = local.AddHours(1);
            return TimeZoneInfo.ConvertTimeToUtc(local, Zone);
        }

        public static (DateTime StartUtc, DateTime EndUtc) DaysToUtcRange(DateOnly from, DateOnly to) =>
            (ToUtc(from, TimeSpan.Zero), ToUtc(to.AddDays(1), TimeSpan.Zero));

        private static DateTime Local(DateOnly date, TimeSpan time) =>
            DateTime.SpecifyKind(date.ToDateTime(TimeOnly.MinValue).Add(time), DateTimeKind.Unspecified);
    }
}
