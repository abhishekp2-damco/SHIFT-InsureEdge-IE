// Go-Live WP-0: subject and body of each policy email (database/mssql-app/017_policy_email_templates.sql).
// Placeholders are written {{Name}}; see PolicyEmailService for the built-in ones.
namespace InsureEdge.Domain.Entities;

public class PolicyEmailTemplate
{
    public long Id { get; set; }
    public long ClientId { get; set; }
    public string TemplateCode { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string HtmlBody { get; set; } = string.Empty;
    public bool IsActive { get; set; } = true;
}
