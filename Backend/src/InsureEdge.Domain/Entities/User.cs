// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
// Passwords stored as BCrypt hash (ADR-002). Never store plaintext passwords.
using System.ComponentModel.DataAnnotations.Schema;

namespace InsureEdge.Domain.Entities;

public class User
{
    public long Id { get; set; }
    public string FirstName { get; set; } = string.Empty;
    public string LastName { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;   // BCrypt hash (ADR-002)
    public bool IsActive { get; set; }
    public long ClientId { get; set; }
    public DateTime CreatedOn { get; set; }

    // Producer self-service login: set only for a Producer's own login, never for staff.
    // Excluded from User Management (UsersController.GetAll) and scopes quote/policy
    // visibility to this producer's own book (ICurrentTenantService, ProducerScope).
    public long? ProducerId { get; set; }
    public Producer? Producer { get; set; }

    public DateTime? LastLoginOn { get; set; }
    public DateTime? PasswordUpdatedOn { get; set; }   // My Profile "Password last changed"

    // Profile fields (User Management / My Profile). Previously kept in the raw-SQL-only
    // user_extended table; on SQL Server they map onto the legacy User table, with the
    // address fields (which legacy User lacks) in its User_App companion table.
    public string? UserCode { get; set; }
    public string? Status { get; set; }
    public bool StatusToggle { get; set; }
    public string? MiddleName { get; set; }
    public string? Suffix { get; set; }
    public DateOnly? DateOfBirth { get; set; }
    public string? Gender { get; set; }
    public string? Bio { get; set; }
    public bool IsRemoteWorking { get; set; }
    public bool IsManager { get; set; }
    public string? OfficeLocation { get; set; }
    public string? Department { get; set; }
    public long? ReportsTo { get; set; }
    public string? AddressLine1 { get; set; }
    public string? AddressLine2 { get; set; }
    public string? CountryCode { get; set; }
    public string? StateCode { get; set; }
    public string? City { get; set; }
    public string? County { get; set; }
    public string? ZipCode { get; set; }
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public string? TelephoneNumber { get; set; }
    public string? TelephoneNumberCc { get; set; }
    public string? AltTelephoneNumber { get; set; }
    public string? AltTelephoneNumberCc { get; set; }
    public string? Extension { get; set; }
    public DateTime? UpdatedOn { get; set; }

    public string FullName => $"{FirstName} {LastName}".Trim();
    public string Initials => $"{(FirstName.Length > 0 ? FirstName[0] : ' ')}{(LastName.Length > 0 ? LastName[0] : ' ')}".Trim().ToUpper();
}
