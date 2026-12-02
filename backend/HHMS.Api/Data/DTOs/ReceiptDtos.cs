using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;
using HHMS.Api.Models;

namespace HHMS.Api.DTOs
{
    public record ReceiptDto
    {
        public Guid Id { get; init; }
        public Guid AppointmentId { get; init; }
        public string PatientName { get; init; } = "";
        public string DoctorName { get; init; } = "";
        public string DepartmentName { get; init; } = "";
        public DateTime AppointmentDateTime { get; init; }
        public EnPaymentMethod PaymentMethod { get; init; }
        public decimal Amount { get; init; }
        public DateTime PaidAt { get; init; }
        public string ReceptionistName { get; init; } = "";

        [JsonIgnore]
        public Guid PatientId { get; init; }
    }

    public record PayRequest
    {
        [Required]
        public EnPaymentMethod? PaymentMethod { get; init; }
    }

    public record ReceiptSearchQuery : PageQuery
    {
        public DateOnly? Date { get; init; }
        public Guid? PatientId { get; init; }
    }

    public record ReceiptFilter
    {
        public Guid? PatientId { get; init; }
        public DateTime? FromUtc { get; init; }
        public DateTime? ToUtc { get; init; }
    }

    public record AppointmentForPayment(Guid Id, EnAppointmentStatus Status, decimal Fee, bool IsPaid);
}
