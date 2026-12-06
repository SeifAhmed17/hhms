namespace HHMS.Api.Models
{
    public class ClsPrescriptionItem
    {
        public Guid Id { get; } = Guid.CreateVersion7();

        public Guid PrescriptionId { get; set; }
        public ClsPrescription Prescription { get; set; } = null!;

        public Guid MedicineId { get; set; }
        public ClsMedicine Medicine { get; set; } = null!;

        public string Dosage { get; set; } = "";
        public int Quantity { get; set; }

        // Set when dispensed: the medicine given (prescribed or substitute) and how much. Null and 0 = not given here.
        public Guid? DispensedMedicineId { get; set; }
        public ClsMedicine? DispensedMedicine { get; set; }
        public int DispensedQuantity { get; set; }

    }
}
