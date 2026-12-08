// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
namespace InsureEdge.Application.DTOs.Client;

// ── List / landing ─────────────────────────────────────────────────────────────
public record ClientListItemDto(
    long Id,
    string ClientCode,
    string CompanyName,
    string Status,
    string TypeOfCompany,
    string? NaicCode,
    string? EmailId,
    string? TelephoneNumber,
    string? DomicileCountry,
    string? StateOfDomicile,
    string CreatedOn
);

// ── Address ────────────────────────────────────────────────────────────────────
public record AddressDto(
    long? Id,
    string AddressType,
    string? AddressLine1,
    string? AddressLine2,
    string? Country,
    string? State,
    string? City,
    string? County,
    string? ZipCode,
    string? Latitude,
    string? Longitude,
    bool IsManual,
    bool IsSameAsLegal = false
);

// ── Contact ────────────────────────────────────────────────────────────────────
public record ContactDto(
    long? Id,
    string ContactType,
    string? Name,
    string? Suffix,
    string? Title,
    string? EmailId,
    string? TelephoneNumber,
    string? TelephoneNumberCc,
    int? Extension,
    string? AltTelephoneNumber,
    string? AltTelephoneNumberCc
);

// ── Office ─────────────────────────────────────────────────────────────────────
public record OfficeDto(
    long? Id,
    string OfficeName,
    string? OfficeType,
    string? AddressLine1,
    string? AddressLine2,
    string? Country,
    string? State,
    string? City,
    string? County,
    string? ZipCode,
    string? Latitude,
    string? Longitude,
    string? ContactName,
    string? ContactSuffix,
    string? ContactTitle,
    string? ContactEmail,
    string? ContactPhone,
    string? ContactPhoneCc,
    int? ContactExt,
    string? ContactAltPhone,
    string? ContactAltPhoneCc,
    List<ContactDto> SecondaryContacts
);

// ── Company (subsidiary) ───────────────────────────────────────────────────────
public record CompanyDto(
    long Id,
    string CompanyCode,
    string CompanyName,
    string Status,
    string? DomicileCountry,
    string? StateOfDomicile,
    string? NaicCode,
    string? EmailId,
    string? TelephoneNumber,
    string? TelephoneNumberCc,
    int? Extension,
    string? FederalTaxId,
    string? Url,
    string? BusinessDescription,
    string? LogoBase64,
    string? LogoContentType,
    AddressDto? LegalAddress,
    AddressDto? MailingAddress,
    ContactDto? PrimaryContact,
    List<ContactDto> SecondaryContacts,
    string CreatedOn,
    string? UpdatedOn
);

// ── Product/LOB ────────────────────────────────────────────────────────────────
public record ProductDto(long Id, string ProductName, string Category);
public record SubProductDto(long Id, string SubProductName, bool IsSelected);

public record ProductAccessDto(
    long ProductId,
    string ProductName,
    string Category,
    int SelectedSubProductCount,
    int JurisdictionCount,
    List<SubProductDto> SubProducts,
    List<JurisdictionDto> Jurisdictions,
    bool IsSelected = false   // SOTP-177: see ProductAccessRules.IsLineOfBusinessSelected
);

public record JurisdictionDto(string StateCode, string StateName);

// ── Full client detail ─────────────────────────────────────────────────────────
public record ClientDetailDto(
    long Id,
    string ClientCode,
    string CompanyName,
    string Status,
    string? TypeOfCompany,
    string? NaicCode,
    string? RegisteredTradeMark,
    string? DomicileCountry,
    string? StateOfDomicile,
    string? StateAllowedToOperate,
    string? FederalTaxId,
    string? OwnedBy,
    string? NumberOfEmployees,
    string? EstDirectWrittenPremium,
    string? YearBusinessStarted,
    string? BusinessDescription,
    string? EmailId,
    string? TelephoneNumber,
    string? TelephoneNumberCc,
    int? Extension,
    string? ClientUrl,
    string? ClientOnboardingDate,
    string? ClientRegistrationDate,
    string? LogoBase64,
    string? LogoContentType,
    AddressDto? LegalAddress,
    AddressDto? MailingAddress,
    ContactDto? PrimaryContact,
    List<ContactDto> SecondaryContacts,
    List<OfficeDto> Offices,
    List<CompanyDto> Companies,
    string CreatedOn,
    string? UpdatedOn
);

// ── Save requests ──────────────────────────────────────────────────────────────
public record SaveClientInfoRequest(
    string CompanyName,
    string? TypeOfCompany,
    string? NaicCode,
    string? RegisteredTradeMark,
    string? DomicileCountry,
    string? StateOfDomicile,
    string? StateAllowedToOperate,
    string? FederalTaxId,
    string? OwnedBy,
    string? NumberOfEmployees,
    string? EstDirectWrittenPremium,
    string? YearBusinessStarted,
    string? BusinessDescription,
    string? EmailId,
    string? TelephoneNumber,
    string? TelephoneNumberCc,
    int? Extension,
    string? ClientUrl,
    string? ClientOnboardingDate,
    string? Status,
    string? LogoBase64,
    string? LogoContentType,
    string? LogoFileName
);

public record SaveAddressRequest(
    string AddressType,
    string? AddressLine1,
    string? AddressLine2,
    string? Country,
    string? State,
    string? City,
    string? County,
    string? ZipCode,
    string? Latitude,
    string? Longitude,
    bool IsManual,
    bool IsSameAsLegal = false
);

public record SaveContactRequest(
    string? Name,
    string? Suffix,
    string? Title,
    string? EmailId,
    string? TelephoneNumber,
    string? TelephoneNumberCc,
    int? Extension,
    string? AltTelephoneNumber,
    string? AltTelephoneNumberCc
);

// Primary + Secondary Contact 1, 2, … saved together; secondaries replace any existing ones.
public record SaveContactsRequest(
    SaveContactRequest Primary,
    List<SaveContactRequest>? SecondaryContacts
);

public record SaveOfficeRequest(
    long? Id,
    string OfficeName,
    string? OfficeType,
    string? AddressLine1,
    string? AddressLine2,
    string? Country,
    string? State,
    string? City,
    string? County,
    string? ZipCode,
    string? Latitude,
    string? Longitude,
    string? ContactName,
    string? ContactSuffix,
    string? ContactTitle,
    string? ContactEmail,
    string? ContactPhone,
    string? ContactPhoneCc,
    int? ContactExt,
    string? ContactAltPhone,
    string? ContactAltPhoneCc,
    List<SaveContactRequest>? SecondaryContacts = null
);

public record SaveCompanyRequest(
    long? Id,
    string CompanyName,
    string? DomicileCountry,
    string? StateOfDomicile,
    string? NaicCode,
    string? EmailId,
    string? TelephoneNumber,
    string? TelephoneNumberCc,
    int? Extension,
    string? FederalTaxId,
    string? Url,
    string? BusinessDescription,
    string? Status,
    string? LogoBase64,
    string? LogoContentType,
    string? LogoFileName,
    SaveAddressRequest? LegalAddress,
    SaveAddressRequest? MailingAddress,
    SaveContactRequest? PrimaryContact,
    List<SaveContactRequest>? SecondaryContacts = null
);

public record SaveProductAccessRequest(
    long ProductId,
    List<long> SubProductIds,
    List<JurisdictionDto> Jurisdictions
);

// SOTP-146: Assign Client Rights. Rows reuse the Group-level permission DTOs
// (InsureEdge.Application.DTOs.Group.ScreenPermissionDto / ScreenPermissionSaveDto) so the
// frontend PermissionMatrix renders client rights exactly like group rights.
public record SaveClientRightsRequest(List<InsureEdge.Application.DTOs.Group.ScreenPermissionSaveDto> Permissions);

// Configured = false: Client Rights never saved, so the client's User Groups have no limit and every
// right is shown as granted. GroupsUpdated: on save, how many User Groups lost permissions.
public record ClientRightsDto(
    bool Configured,
    List<InsureEdge.Application.DTOs.Group.ScreenPermissionDto> Rights,
    int GroupsUpdated = 0);
