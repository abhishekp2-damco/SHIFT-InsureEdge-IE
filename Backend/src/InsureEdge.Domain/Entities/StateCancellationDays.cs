// Go-Live WP-4 (SOTP-360): the number of days an insured has to pay a missed installment before the
// policy is cancelled, per risk state (the "Non Payment" column of the State Notice Timeline Schedule).
// The Pending Cancellation notice's CancelDate = notice date + NonPaymentDays + 1
// (database/mssql-app/050_pending_cancellation.sql).
namespace InsureEdge.Domain.Entities;

public class StateCancellationDays
{
    public long Id { get; set; }
    public long ClientId { get; set; }
    public string StateAbbreviation { get; set; } = string.Empty;
    public int NonPaymentDays { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedOn { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedOn { get; set; }
}
