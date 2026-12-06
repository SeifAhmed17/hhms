namespace HHMS.Api.Services
{
    public static class PhoneFormatter
    {
        private const string EgyptCode = "20";

        public static string? ToInternational(string? phone)
        {
            if (string.IsNullOrWhiteSpace(phone))
                return null;

            var digits = string.Concat(phone
                .Where(char.IsDigit)
                .Select(c => (char)('0' + (int)char.GetNumericValue(c))));
            if (digits.Length == 0)
                return null;

            if (phone.TrimStart().StartsWith('+'))
                return "+" + digits;
            if (digits.StartsWith("00"))
                return "+" + digits[2..];
            if (digits.StartsWith('0'))
                return "+" + EgyptCode + digits[1..];
            if (digits.Length == 10 && digits[0] == '1')
                return "+" + EgyptCode + digits;
            return "+" + digits;
        }

        // Every save goes through here, so numbers are kept in one format: +201001234567.
        public static IEnumerable<string> Normalize(IEnumerable<string> phones) =>
            phones.Select(ToInternational).OfType<string>().Distinct();

        public const string InvalidMessage =
            "Check the phone number: an Egyptian mobile has 10 digits after +20, e.g. +201001234567.";

        // Egypt: 9 digits after +20 for a landline, 10 for a mobile. Elsewhere 7 to 15 digits in all.
        public static bool IsValid(string? phone)
        {
            var international = ToInternational(phone);
            if (international is null)
                return false;
            var digits = international.Length - 1;
            if (international.StartsWith("+" + EgyptCode))
                return digits - EgyptCode.Length is 9 or 10;
            return digits is >= 7 and <= 15;
        }
    }
}
