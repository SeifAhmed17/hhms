namespace HHMS.Api.Models
{
    /// <summary>
    /// What doctors, receptionists and pharmacists have in common, so the admin's staff screens
    /// can edit, deactivate and reset any of them with the same code.
    /// </summary>
    public interface IStaffMember
    {
        Guid Id { get; }
        ClsPerson Person { get; }
        ClsApplicationUser User { get; }
        decimal Salary { get; set; }
    }
}
