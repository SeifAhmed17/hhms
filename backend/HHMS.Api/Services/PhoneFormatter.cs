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
    }
}
