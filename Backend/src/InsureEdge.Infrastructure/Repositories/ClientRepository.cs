// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
using InsureEdge.Application.DTOs.Client;
using InsureEdge.Application.DTOs.Group;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Services;
using InsureEdge.Application.Validation;
using InsureEdge.Domain.Entities;
using InsureEdge.Infrastructure.Data;
using InsureEdge.Infrastructure.Services;
using Microsoft.EntityFrameworkCore;

namespace InsureEdge.Infrastructure.Repositories;

public class ClientRepository(InsureEdgeDbContext db) : IClientRepository
{
    // ── List ──────────────────────────────────────────────────────────────────
    public async Task<(List<ClientListItemDto> Items, int Total)> GetListAsync(
        long clientId, string? search, int page, int pageSize)
    {
        // In the SHIFT platform the "client management" list is visible only to
        // a platform admin who sees ALL clients (or the current tenant's record).
        // For now we return the single tenant client plus any sub-clients if needed.
        var q = db.Clients.AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
            q = q.Where(c => c.CompanyName.Contains(search) || (c.ClientCode != null && c.ClientCode.Contains(search)));

        var total = await q.CountAsync();
        var items = await q
            .OrderBy(c => c.CompanyName)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(c => new ClientListItemDto(
                c.Id,
                c.ClientCode ?? c.Id.ToString("D5"),
                c.CompanyName,
                c.Status,
                c.TypeOfCompany ?? "-",
                c.NaicCode,
                c.EmailId,
                c.TelephoneNumber,
                c.DomicileCountry,
                c.StateOfDomicile,
                c.CreatedOn.ToString("MM-dd-yyyy")))
            .ToListAsync();
        return (items, total);
    }

    // ── Detail ─────────────────────────────────────────────────────────────────
    public async Task<ClientDetailDto?> GetDetailAsync(long clientId)
    {
        var c = await db.Clients
            .Include(x => x.Addresses)
            .Include(x => x.Contacts)
            .Include(x => x.Offices)
                .ThenInclude(o => o.SecondaryContacts)
            .Include(x => x.Companies)
                .ThenInclude(co => co.Addresses)
            .Include(x => x.Companies)
                .ThenInclude(co => co.Contacts)
            .FirstOrDefaultAsync(x => x.Id == clientId);

        if (c == null) return null;

        var legal   = c.Addresses.FirstOrDefault(a => a.AddressType == "Legal");
        var mailing = c.Addresses.FirstOrDefault(a => a.AddressType == "Mailing");
        var contact = c.Contacts.FirstOrDefault(ct => ct.ContactType == "Primary");
        var secondaryContacts = c.Contacts
            .Where(ct => ct.ContactType == "Secondary")
            .OrderBy(ct => ct.SortOrder)
            .Select(ct => MapContact(ct)!)
            .ToList();

        return new ClientDetailDto(
            c.Id,
            c.ClientCode ?? c.Id.ToString("D5"),
            c.CompanyName,
            c.Status,
            c.TypeOfCompany,
            c.NaicCode,
            c.RegisteredTradeMark,
            c.DomicileCountry,
            c.StateOfDomicile,
            c.StateAllowedToOperate,
            c.FederalTaxId,
            c.OwnedBy,
            c.NumberOfEmployees,
            c.EstDirectWrittenPremium,
            c.YearBusinessStarted,
            c.BusinessDescription,
            c.EmailId,
            c.TelephoneNumber,
            c.TelephoneNumberCc,
            c.Extension,
            c.ClientUrl,
            c.ClientOnboardingDate?.ToString("MM-dd-yyyy"),
            c.ClientRegistrationDate?.ToString("MM-dd-yyyy"),
            c.LogoData != null ? Convert.ToBase64String(c.LogoData) : null,
            c.LogoContentType,
            MapAddress(legal),
            MapAddress(mailing),
            MapContact(contact),
            secondaryContacts,
            c.Offices.Select(MapOffice).ToList(),
            c.Companies.Select(MapCompany).ToList(),
            c.CreatedOn.ToString("MM-dd-yyyy"),
            c.UpdatedOn?.ToString("MM-dd-yyyy")
        );
    }

    // ── Update client info ─────────────────────────────────────────────────────
    public async Task UpdateInfoAsync(long clientId, SaveClientInfoRequest req, long userId)
    {
        var c = await db.Clients.FindAsync(clientId)
            ?? throw new KeyNotFoundException($"Client {clientId} not found.");

        c.CompanyName = req.CompanyName;
        c.TypeOfCompany = req.TypeOfCompany;
        c.NaicCode = req.NaicCode;
        c.RegisteredTradeMark = req.RegisteredTradeMark;
        c.DomicileCountry = req.DomicileCountry;
        c.StateOfDomicile = req.StateOfDomicile;
        c.StateAllowedToOperate = req.StateAllowedToOperate;
        c.FederalTaxId = req.FederalTaxId;
        c.OwnedBy = req.OwnedBy;
        c.NumberOfEmployees = req.NumberOfEmployees;
        c.EstDirectWrittenPremium = req.EstDirectWrittenPremium;
        c.YearBusinessStarted = req.YearBusinessStarted;
        c.BusinessDescription = req.BusinessDescription;
        c.EmailId = req.EmailId;
        c.TelephoneNumber = NormalizeOptionalPhone(req.TelephoneNumber);
        c.TelephoneNumberCc = PhoneCountryCode(req.TelephoneNumber, req.TelephoneNumberCc);
        c.Extension = req.Extension;
        c.ClientUrl = req.ClientUrl;
        c.Status = req.Status ?? c.Status;
        if (DateOnly.TryParse(req.ClientOnboardingDate, out var od)) c.ClientOnboardingDate = od;
        if (!string.IsNullOrEmpty(req.LogoBase64))
        {
            c.LogoData = Convert.FromBase64String(req.LogoBase64);
            c.LogoContentType = req.LogoContentType;
            c.LogoFileName = req.LogoFileName;
        }
        c.UpdatedBy = userId;
        c.UpdatedOn = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync();
    }

    // ── Address ────────────────────────────────────────────────────────────────
    public async Task SaveAddressAsync(long clientId, SaveAddressRequest req, long userId)
    {
        req = ClientValidator.NormalizeAddress(req);
        if (req.IsSameAsLegal)
        {
            var legal = await db.ClientAddresses
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.ClientId == clientId && a.AddressType == ClientValidator.LegalAddressType);
            if (ClientValidator.ValidateSameAsLegal(req, MapAddress(legal)) is { } error)
                throw new ArgumentException(error);
        }
        var addr = await db.ClientAddresses
            .FirstOrDefaultAsync(a => a.ClientId == clientId && a.AddressType == req.AddressType);

        if (addr == null)
        {
            addr = new ClientAddress { ClientId = clientId };
            db.ClientAddresses.Add(addr);
        }
        addr.AddressType = req.AddressType;
        addr.AddressLine1 = req.AddressLine1;
        addr.AddressLine2 = req.AddressLine2;
        addr.Country = req.Country;
        addr.State = req.State;
        addr.City = req.City;
        addr.County = req.County;
        addr.ZipCode = req.ZipCode;
        addr.Latitude = req.Latitude;
        addr.Longitude = req.Longitude;
        addr.IsManual = req.IsManual;
        addr.IsSameAsLegal = req.AddressType == "Mailing" && req.IsSameAsLegal;
        await db.SaveChangesAsync();
    }

    // ── Contact ────────────────────────────────────────────────────────────────
    public async Task SaveContactAsync(long clientId, SaveContactRequest req, long userId)
    {
        await UpsertPrimaryContactAsync(clientId, req);
        await db.SaveChangesAsync();
    }

    public async Task SaveContactsAsync(long clientId, SaveContactsRequest req, long userId)
    {
        await using var tx = await db.Database.BeginTransactionAsync();
        await UpsertPrimaryContactAsync(clientId, req.Primary);

        var existing = await db.ClientContacts
            .Where(c => c.ClientId == clientId && c.ContactType == "Secondary")
            .ToListAsync();
        db.ClientContacts.RemoveRange(existing);
        // Flush deletes first so re-inserted sort orders don't collide with the unique index.
        await db.SaveChangesAsync();

        var order = 1;
        foreach (var s in req.SecondaryContacts ?? [])
        {
            var ct = new ClientContact { ClientId = clientId, ContactType = "Secondary", SortOrder = order++ };
            ApplyContact(ct, s);
            db.ClientContacts.Add(ct);
        }
        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    private async Task UpsertPrimaryContactAsync(long clientId, SaveContactRequest req)
    {
        var ct = await db.ClientContacts
            .FirstOrDefaultAsync(c => c.ClientId == clientId && c.ContactType == "Primary");

        if (ct == null)
        {
            ct = new ClientContact { ClientId = clientId, ContactType = "Primary" };
            db.ClientContacts.Add(ct);
        }
        ApplyContact(ct, req);
    }

    private static void ApplyContact(ClientContact ct, SaveContactRequest req)
    {
        ct.Name = req.Name;
        ct.Suffix = req.Suffix;
        ct.Title = req.Title;
        ct.EmailId = req.EmailId;
        ct.TelephoneNumber = NormalizeOptionalPhone(req.TelephoneNumber);
        ct.TelephoneNumberCc = PhoneCountryCode(req.TelephoneNumber, req.TelephoneNumberCc);
        ct.Extension = req.Extension;
        ct.AltTelephoneNumber = NormalizeOptionalPhone(req.AltTelephoneNumber);
        ct.AltTelephoneNumberCc = PhoneCountryCode(req.AltTelephoneNumber, req.AltTelephoneNumberCc);
    }

    // ── Office ─────────────────────────────────────────────────────────────────
    public async Task<long> SaveOfficeAsync(long clientId, SaveOfficeRequest req, long userId)
    {
        ClientOffice office;
        if (req.Id.HasValue)
        {
            office = await db.ClientOffices
                .Include(o => o.SecondaryContacts)
                .FirstOrDefaultAsync(o => o.Id == req.Id.Value && o.ClientId == clientId)
                ?? throw new KeyNotFoundException("Office not found.");
            office.UpdatedBy = userId;
            office.UpdatedOn = DateTimeOffset.UtcNow;
        }
        else
        {
            office = new ClientOffice { ClientId = clientId, CreatedBy = userId, CreatedOn = DateTimeOffset.UtcNow };
            db.ClientOffices.Add(office);
        }
        office.OfficeName = req.OfficeName;
        office.OfficeType = req.OfficeType;
        office.AddressLine1 = req.AddressLine1;
        office.AddressLine2 = req.AddressLine2;
        office.Country = req.Country;
        office.State = req.State;
        office.City = req.City;
        office.County = req.County;
        office.ZipCode = req.ZipCode;
        office.Latitude = req.Latitude;
        office.Longitude = req.Longitude;
        office.ContactName = req.ContactName;
        office.ContactSuffix = req.ContactSuffix;
        office.ContactTitle = req.ContactTitle;
        office.ContactEmail = req.ContactEmail;
        office.ContactPhone = NormalizeOptionalPhone(req.ContactPhone);
        office.ContactPhoneCc = PhoneCountryCode(req.ContactPhone, req.ContactPhoneCc);
        office.ContactExt = req.ContactExt;
        office.ContactAltPhone = NormalizeOptionalPhone(req.ContactAltPhone);
        office.ContactAltPhoneCc = PhoneCountryCode(req.ContactAltPhone, req.ContactAltPhoneCc);

        // Secondary contacts are replaced wholesale on every save (no unique index to collide with).
        office.SecondaryContacts.Clear();
        var order = 1;
        foreach (var s in req.SecondaryContacts ?? [])
        {
            office.SecondaryContacts.Add(new ClientOfficeContact
            {
                SortOrder = order++,
                Name = s.Name,
                Suffix = s.Suffix,
                Title = s.Title,
                EmailId = s.EmailId,
                TelephoneNumber = NormalizeOptionalPhone(s.TelephoneNumber),
                TelephoneNumberCc = PhoneCountryCode(s.TelephoneNumber, s.TelephoneNumberCc),
                Extension = s.Extension,
                AltTelephoneNumber = NormalizeOptionalPhone(s.AltTelephoneNumber),
                AltTelephoneNumberCc = PhoneCountryCode(s.AltTelephoneNumber, s.AltTelephoneNumberCc),
            });
        }
        await db.SaveChangesAsync();
        return office.Id;
    }

    public async Task DeleteOfficeAsync(long clientId, long officeId)
    {
        var office = await db.ClientOffices
            .FirstOrDefaultAsync(o => o.Id == officeId && o.ClientId == clientId)
            ?? throw new KeyNotFoundException("Office not found.");
        db.ClientOffices.Remove(office);
        await db.SaveChangesAsync();
    }

    // ── Company ────────────────────────────────────────────────────────────────
    public async Task<long> SaveCompanyAsync(long clientId, SaveCompanyRequest req, long userId)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        ClientCompany company;
        if (req.Id.HasValue)
        {
            company = await db.ClientCompanies
                .Include(x => x.Addresses)
                .Include(x => x.Contacts)
                .FirstOrDefaultAsync(c => c.Id == req.Id.Value && c.ClientId == clientId)
                ?? throw new KeyNotFoundException("Company not found.");
            company.UpdatedBy = userId;
            company.UpdatedOn = DateTimeOffset.UtcNow;
        }
        else
        {
            // Serialize per-client numbering so two concurrent creates cannot receive the same code.
            await db.Database.AcquireTransactionLockAsync($"client-company-code:{clientId}");
            var existingCodes = await db.ClientCompanies
                .Where(c => c.ClientId == clientId)
                .Select(c => c.CompanyCode)
                .ToListAsync();
            var usedNumbers = existingCodes
                .Select(code => long.TryParse(code, out var number) ? number : 0)
                .Where(number => number > 0)
                .ToHashSet();
            var companyNumber = existingCodes.Count + 1L;
            while (usedNumbers.Contains(companyNumber)) companyNumber++;
            company = new ClientCompany
            {
                ClientId = clientId,
                CompanyCode = companyNumber.ToString("D5"),
                CreatedBy = userId,
                CreatedOn = DateTimeOffset.UtcNow
            };
            db.ClientCompanies.Add(company);
        }
        company.CompanyName = req.CompanyName;
        company.DomicileCountry = req.DomicileCountry;
        company.StateOfDomicile = req.StateOfDomicile;
        company.NaicCode = req.NaicCode;
        company.EmailId = req.EmailId;
        company.TelephoneNumber = NormalizeOptionalPhone(req.TelephoneNumber);
        company.TelephoneNumberCc = PhoneCountryCode(req.TelephoneNumber, req.TelephoneNumberCc);
        company.Extension = req.Extension;
        company.FederalTaxId = req.FederalTaxId;
        company.Url = req.Url;
        company.BusinessDescription = req.BusinessDescription;
        company.Status = req.Status ?? company.Status;
        if (!string.IsNullOrEmpty(req.LogoBase64))
        {
            company.LogoData = Convert.FromBase64String(req.LogoBase64);
            company.LogoContentType = req.LogoContentType;
            company.LogoFileName = req.LogoFileName;
        }
        await db.SaveChangesAsync();

        if (req.LegalAddress != null) await SaveCompanyAddressInternalAsync(company.Id, req.LegalAddress with { AddressType = "Legal" });
        if (req.MailingAddress != null) await SaveCompanyAddressInternalAsync(company.Id, req.MailingAddress with { AddressType = "Mailing" });
        if (req.PrimaryContact != null) await SaveCompanyContactInternalAsync(company.Id, req.PrimaryContact);

        if (req.SecondaryContacts is { } secondary)
        {
            var oldSecondary = await db.CompanyContacts
                .Where(c => c.CompanyId == company.Id && c.ContactType != "Primary")
                .ToListAsync();
            db.CompanyContacts.RemoveRange(oldSecondary);
            for (var i = 0; i < secondary.Count; i++)
            {
                var item = secondary[i];
                db.CompanyContacts.Add(new CompanyContact
                {
                    CompanyId = company.Id,
                    ContactType = $"Secondary{i + 1}",
                    Name = item.Name,
                    Suffix = item.Suffix,
                    Title = item.Title,
                    EmailId = item.EmailId,
                    TelephoneNumber = NormalizeOptionalPhone(item.TelephoneNumber),
                    TelephoneNumberCc = PhoneCountryCode(item.TelephoneNumber, item.TelephoneNumberCc),
                    Extension = item.Extension,
                    AltTelephoneNumber = NormalizeOptionalPhone(item.AltTelephoneNumber),
                    AltTelephoneNumberCc = PhoneCountryCode(item.AltTelephoneNumber, item.AltTelephoneNumberCc)
                });
            }
        }
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return company.Id;
    }

    public async Task DeleteCompanyAsync(long clientId, long companyId)
    {
        var company = await db.ClientCompanies
            .FirstOrDefaultAsync(c => c.Id == companyId && c.ClientId == clientId)
            ?? throw new KeyNotFoundException("Company not found.");
        db.ClientCompanies.Remove(company);
        await db.SaveChangesAsync();
    }

    public async Task SaveCompanyAddressAsync(long clientId, long companyId, SaveAddressRequest req)
    {
        await EnsureCompanyOwnedAsync(clientId, companyId);
        await SaveCompanyAddressInternalAsync(companyId, req);
    }

    private async Task SaveCompanyAddressInternalAsync(long companyId, SaveAddressRequest req)
    {
        req = ClientValidator.NormalizeAddress(req);
        if (req.IsSameAsLegal)
        {
            var legal = await db.CompanyAddresses
                .AsNoTracking()
                .FirstOrDefaultAsync(a => a.CompanyId == companyId && a.AddressType == ClientValidator.LegalAddressType);
            if (ClientValidator.ValidateSameAsLegal(req, MapCompanyAddress(legal)) is { } error)
                throw new ArgumentException(error);
        }
        var addr = await db.CompanyAddresses
            .FirstOrDefaultAsync(a => a.CompanyId == companyId && a.AddressType == req.AddressType);

        if (addr == null)
        {
            addr = new CompanyAddress { CompanyId = companyId };
            db.CompanyAddresses.Add(addr);
        }
        addr.AddressType = req.AddressType;
        addr.AddressLine1 = req.AddressLine1;
        addr.AddressLine2 = req.AddressLine2;
        addr.Country = req.Country;
        addr.State = req.State;
        addr.City = req.City;
        addr.County = req.County;
        addr.ZipCode = req.ZipCode;
        addr.Latitude = req.Latitude;
        addr.Longitude = req.Longitude;
        addr.IsManual = req.IsManual;
        addr.IsSameAsLegal = req.AddressType == ClientValidator.MailingAddressType && req.IsSameAsLegal;
        await db.SaveChangesAsync();
    }

    public async Task SaveCompanyContactAsync(long clientId, long companyId, SaveContactRequest req)
    {
        await EnsureCompanyOwnedAsync(clientId, companyId);
        await SaveCompanyContactInternalAsync(companyId, req);
    }

    private async Task SaveCompanyContactInternalAsync(long companyId, SaveContactRequest req)
    {
        var ct = await db.CompanyContacts
            .FirstOrDefaultAsync(c => c.CompanyId == companyId && c.ContactType == "Primary");

        if (ct == null)
        {
            ct = new CompanyContact { CompanyId = companyId, ContactType = "Primary" };
            db.CompanyContacts.Add(ct);
        }
        ct.Name = req.Name;
        ct.Suffix = req.Suffix;
        ct.Title = req.Title;
        ct.EmailId = req.EmailId;
        ct.TelephoneNumber = NormalizeOptionalPhone(req.TelephoneNumber);
        ct.TelephoneNumberCc = PhoneCountryCode(req.TelephoneNumber, req.TelephoneNumberCc);
        ct.Extension = req.Extension;
        ct.AltTelephoneNumber = NormalizeOptionalPhone(req.AltTelephoneNumber);
        ct.AltTelephoneNumberCc = PhoneCountryCode(req.AltTelephoneNumber, req.AltTelephoneNumberCc);
        await db.SaveChangesAsync();
    }

    private static string? NormalizeOptionalPhone(string? phone) =>
        string.IsNullOrWhiteSpace(phone) ? null : ClientValidator.NormalizePhone(phone);

    private static string? PhoneCountryCode(string? phone, string? countryCode) =>
        string.IsNullOrWhiteSpace(phone) ? countryCode : countryCode ?? "+1";

    // ── Products ───────────────────────────────────────────────────────────────
    public async Task<List<ProductDto>> GetAllProductsAsync()
        => await db.InsuranceProducts
            .Where(p => p.IsActive)
            .OrderBy(p => p.Category).ThenBy(p => p.ProductName)
            .Select(p => new ProductDto(p.Id, p.ProductName, p.Category))
            .ToListAsync();

    // ── Client Rights (SOTP-146) ──────────────────────────────────────────────
    // Every visible screen (the module/sub-module master) with the client's grant merged in, except
    // the Client Management module, which Shift keeps out of Client Rights (ClientRightsLimit).
    // Same ordering as GET api/groups/screens so client rights and group rights list screens alike.
    // Not configured yet (no rows) = no limit on the client's groups, so every permission is shown
    // as granted; that is what the client effectively has until Client Rights are first saved.
    public async Task<ClientRightsDto> GetRightsAsync(long clientId)
    {
        var granted = await db.ClientScreenPermissions
            .Where(p => p.ClientId == clientId)
            .ToDictionaryAsync(p => p.ScreenId);
        var configured = granted.Count > 0;

        var screens = (await db.AppScreens
            .Where(s => s.IsVisible)
            .Include(s => s.Module)
            .OrderBy(s => s.Module!.DisplayOrder)
            .ThenBy(s => s.Module!.ModuleName)
            .ThenBy(s => s.ScreenName)
            .ToListAsync())
            .Where(s => !ClientRightsLimit.IsExemptModule(s.Module?.ModuleName))
            .ToList();

        var rights = screens.Select(s =>
        {
            granted.TryGetValue(s.Id, out var p);
            bool Has(Func<ScreenPermissions, bool> flag) => configured ? p is not null && flag(p) : true;
            return new ScreenPermissionDto(
                s.Id, s.ScreenCode ?? "", s.ScreenName, s.ModuleId, s.Module?.ModuleName ?? "",
                Has(x => x.IsViewPermission) || ClientRightsLimit.IsAlwaysViewModule(s.Module?.ModuleName),
                Has(x => x.IsCreatePermission), Has(x => x.IsEditPermission),
                Has(x => x.IsDuplicatePermission), Has(x => x.IsUploadPermission), Has(x => x.IsDownloadPermission),
                Has(x => x.IsViewSensitiveInfo), Has(x => x.IsAccessSensitiveDoc), Has(x => x.IsApproveReject));
        }).ToList();

        return new ClientRightsDto(configured, rights);
    }

    // Full replace, like GroupRepository / IntermediaryScreenPermissionService: delete the client's
    // rows, then insert what was sent. Rows with no flag set are not stored (no row = no access), and
    // ids that are not a visible screen are skipped, so a stale page cannot hit the FK.
    // Client Management screens are not part of Client Rights: they are stored as fully granted, so
    // a saved configuration always has rows (see ClientRightsLimit).
    // Then everything the client's users hold is cut down to the new rights in the same transaction:
    // User Groups, User Rights (user_screen) and Distribution "Assigned Rights".
    // Returns how many groups lost at least one permission.
    public async Task<int> SaveRightsAsync(long clientId, List<ScreenPermissionSaveDto> permissions, long userId)
    {
        var visibleScreens = await db.AppScreens
            .Where(s => s.IsVisible)
            .Select(s => new { s.Id, ModuleName = s.Module != null ? s.Module.ModuleName : "" })
            .ToListAsync();
        var sent = permissions.ToDictionary(p => p.ScreenId);

        var rights = visibleScreens
            .Select(s =>
            {
                if (ClientRightsLimit.IsExemptModule(s.ModuleName)) return ClientRightsLimit.Full(s.Id);
                var p = sent.GetValueOrDefault(s.Id) ?? ClientRightsLimit.None(s.Id);
                return ClientRightsLimit.IsAlwaysViewModule(s.ModuleName) ? p with { IsViewPermission = true } : p;
            })
            .Where(ClientRightsLimit.HasAny)
            .ToList();
        var limit = ClientRightsLimit.BuildLimit(rights, await db.ClientRightsExemptScreenIdsAsync());

        await using var tx = await db.Database.BeginTransactionAsync();

        var existing = await db.ClientScreenPermissions.Where(p => p.ClientId == clientId).ToListAsync();
        db.ScreenPermissions.RemoveRange(existing);
        await db.SaveChangesAsync();

        var now = DateTimeOffset.UtcNow;
        db.ScreenPermissions.AddRange(rights.Select(p => new ScreenPermissions
        {
            GroupId = null, // a Client Right, not a group right
            ClientId = clientId,
            ScreenId = p.ScreenId,
            IsViewPermission = p.IsViewPermission,
            IsCreatePermission = p.IsCreatePermission,
            IsEditPermission = p.IsEditPermission,
            IsDuplicatePermission = p.IsDuplicatePermission,
            IsUploadPermission = p.IsUploadPermission,
            IsDownloadPermission = p.IsDownloadPermission,
            IsViewSensitiveInfo = p.IsViewSensitiveInfo,
            IsAccessSensitiveDoc = p.IsAccessSensitiveDoc,
            IsApproveReject = p.IsApproveReject,
            UpdatedBy = userId > 0 ? userId : null,
            UpdatedOn = now,
        }));

        var groupsUpdated = await TrimGroupPermissionsAsync(clientId, limit);
        await TrimIntermediaryPermissionsAsync(clientId, limit);

        await db.SaveChangesAsync();
        await TrimUserRightsAsync(clientId);
        await tx.CommitAsync();
        return groupsUpdated;
    }

    // Distribution "Assigned Rights": the client's intermediary grants, cut down the same way.
    private async Task TrimIntermediaryPermissionsAsync(long clientId, Dictionary<long, ScreenPermissionSaveDto> limit)
    {
        var rows = await db.IntermediaryScreenPermissions.Where(p => p.ClientId == clientId).ToListAsync();
        foreach (var row in rows)
        {
            var current = new ScreenPermissionSaveDto(row.ScreenId,
                row.IsViewPermission, row.IsCreatePermission, row.IsEditPermission, row.IsDuplicatePermission,
                row.IsUploadPermission, row.IsDownloadPermission, row.IsViewSensitiveInfo, row.IsAccessSensitiveDoc,
                row.IsApproveReject);
            var allowed = ClientRightsLimit.Clamp(current, limit.GetValueOrDefault(row.ScreenId));
            if (allowed == current) continue;
            if (!ClientRightsLimit.HasAny(allowed)) { db.IntermediaryScreenPermissions.Remove(row); continue; }
            row.IsViewPermission = allowed.IsViewPermission;
            row.IsCreatePermission = allowed.IsCreatePermission;
            row.IsEditPermission = allowed.IsEditPermission;
            row.IsDuplicatePermission = allowed.IsDuplicatePermission;
            row.IsUploadPermission = allowed.IsUploadPermission;
            row.IsDownloadPermission = allowed.IsDownloadPermission;
            row.IsViewSensitiveInfo = allowed.IsViewSensitiveInfo;
            row.IsAccessSensitiveDoc = allowed.IsAccessSensitiveDoc;
            row.IsApproveReject = allowed.IsApproveReject;
        }
    }

    // User Management "User Rights" (user_screen, no EF entity): cut the client's users down to the
    // stored Client Rights. Screens Client Rights do not list (hidden, Client Management) are left alone.
    // SQL Server: same statement in T-SQL on the legacy UserScreen/User/AppScreen tables. A Client Right is a
    // ScreenPermissions row with no group, intermediary or adjuster (OutSystems keeps intermediary rights there too).
    private Task TrimUserRightsAsync(long clientId) => db.Database.ExecuteSqlRawAsync(
        """
        WITH lim AS (
            SELECT s.Id AS ScreenId,
                   ISNULL(c.IsViewPermission, 0) AS v, ISNULL(c.IsCreatePermission, 0) AS cr,
                   ISNULL(c.IsEditPermission, 0) AS ed, ISNULL(c.IsDuplicatePermission, 0) AS du,
                   ISNULL(c.IsUploadPermission, 0) AS up, ISNULL(c.IsDownloadPermission, 0) AS dl,
                   ISNULL(c.IsViewSensitiveInfo, 0) AS vs, ISNULL(c.IsAccessSensitiveDoc, 0) AS ad,
                   ISNULL(c.IsApproveReject, 0) AS ar
            FROM [AppScreen] s
            JOIN [AppScreen_App] sa ON sa.Id = s.Id
            LEFT JOIN [Module] m ON m.Id = s.ModuleId
            LEFT JOIN [ScreenPermissions] c ON c.ScreenID = s.Id AND c.ClientID = {0} AND c.GroupId IS NULL
                 AND ISNULL(c.IntermediaryId, 0) = 0 AND ISNULL(c.AdjusterId, 0) = 0
            WHERE sa.IsVisible = 1 AND LOWER(LTRIM(RTRIM(ISNULL(m.ModuleName, N'')))) <> LOWER({1})
        )
        UPDATE us SET
            IsViewPermission      = CASE WHEN lim.v  = 1 THEN us.IsViewPermission      ELSE 0 END,
            IsCreatePermission    = CASE WHEN lim.cr = 1 THEN us.IsCreatePermission    ELSE 0 END,
            IsEditPermission      = CASE WHEN lim.ed = 1 THEN us.IsEditPermission      ELSE 0 END,
            IsDuplicatePermission = CASE WHEN lim.du = 1 THEN us.IsDuplicatePermission ELSE 0 END,
            IsUploadPermission    = CASE WHEN lim.up = 1 THEN us.IsUploadPermission    ELSE 0 END,
            IsDownloadPermission  = CASE WHEN lim.dl = 1 THEN us.IsDownloadPermission  ELSE 0 END,
            IsViewSensitiveInfo   = CASE WHEN lim.vs = 1 THEN us.IsViewSensitiveInfo   ELSE 0 END,
            IsAccessSensitiveDoc  = CASE WHEN lim.ad = 1 THEN us.IsAccessSensitiveDoc  ELSE 0 END,
            IsApproveReject       = CASE WHEN lim.ar = 1 THEN us.IsApproveReject       ELSE 0 END,
            AllAccess             = CASE WHEN lim.v = 1 AND lim.cr = 1 AND lim.ed = 1 AND lim.du = 1 AND lim.up = 1
                                          AND lim.dl = 1 AND lim.vs = 1 AND lim.ad = 1 AND lim.ar = 1
                                         THEN us.AllAccess ELSE 0 END
        FROM [UserScreen] us
        JOIN lim ON lim.ScreenId = us.ScreenID
        JOIN [User] u ON u.Id = us.UserId
        WHERE u.ClientId = {0};

        DELETE us FROM [UserScreen] us
        JOIN [User] u ON u.Id = us.UserId
        WHERE u.ClientId = {0}
          AND NOT (us.IsViewPermission = 1 OR us.IsCreatePermission = 1 OR us.IsEditPermission = 1
                   OR us.IsDuplicatePermission = 1 OR us.IsUploadPermission = 1 OR us.IsDownloadPermission = 1
                   OR us.IsViewSensitiveInfo = 1 OR us.IsAccessSensitiveDoc = 1 OR us.IsApproveReject = 1);
        """, clientId, ClientRightsLimit.ExemptModuleName);

    // Removes from the client's group grants everything the new Client Rights no longer allow.
    private async Task<int> TrimGroupPermissionsAsync(long clientId, Dictionary<long, ScreenPermissionSaveDto> limit)
    {
        // Group rows only: Client Rights live in the same table with no group.
        var groupRows = await db.ScreenPermissions.Where(sp => sp.ClientId == clientId && sp.GroupId != null).ToListAsync();
        var changedGroups = new HashSet<long>();
        foreach (var row in groupRows)
        {
            var current = new ScreenPermissionSaveDto(row.ScreenId,
                row.IsViewPermission, row.IsCreatePermission, row.IsEditPermission, row.IsDuplicatePermission,
                row.IsUploadPermission, row.IsDownloadPermission, row.IsViewSensitiveInfo, row.IsAccessSensitiveDoc,
                row.IsApproveReject);
            var allowed = ClientRightsLimit.Clamp(current, limit.GetValueOrDefault(row.ScreenId));
            if (allowed == current) continue;

            changedGroups.Add(row.GroupId!.Value);
            if (!ClientRightsLimit.HasAny(allowed))
            {
                db.ScreenPermissions.Remove(row);
                continue;
            }
            row.IsViewPermission = allowed.IsViewPermission;
            row.IsCreatePermission = allowed.IsCreatePermission;
            row.IsEditPermission = allowed.IsEditPermission;
            row.IsDuplicatePermission = allowed.IsDuplicatePermission;
            row.IsUploadPermission = allowed.IsUploadPermission;
            row.IsDownloadPermission = allowed.IsDownloadPermission;
            row.IsViewSensitiveInfo = allowed.IsViewSensitiveInfo;
            row.IsAccessSensitiveDoc = allowed.IsAccessSensitiveDoc;
            row.IsApproveReject = allowed.IsApproveReject;
        }
        return changedGroups.Count;
    }

    public async Task<List<ProductAccessDto>> GetProductAccessAsync(long clientId, long companyId)
    {
        await EnsureCompanyOwnedAsync(clientId, companyId);
        var products = await db.InsuranceProducts
            .Include(p => p.SubProducts)
            .Where(p => p.IsActive)
            .ToListAsync();

        var accessList = await db.CompanyProductAccess
            .Include(a => a.SelectedSubProducts).ThenInclude(sp => sp.SubProduct)
            .Include(a => a.Jurisdictions)
            .Where(a => a.CompanyId == companyId)
            .ToListAsync();

        return products.Select(p =>
        {
            var access = accessList.FirstOrDefault(a => a.ProductId == p.Id);
            var selectedIds = access?.SelectedSubProducts.Select(s => s.SubProductId).ToHashSet() ?? [];
            return new ProductAccessDto(
                p.Id,
                p.ProductName,
                p.Category,
                selectedIds.Count,
                access?.Jurisdictions.Count ?? 0,
                p.SubProducts.OrderBy(s => s.DisplayOrder).ThenBy(s => s.Id)
                    .Select(s => new SubProductDto(s.Id, s.SubProductName, selectedIds.Contains(s.Id))).ToList(),
                access?.Jurisdictions.OrderBy(j => j.StateName).Select(j => new JurisdictionDto(j.StateCode, j.StateName)).ToList() ?? [],
                ProductAccessRules.IsLineOfBusinessSelected(p.SubProducts.Count, access != null, selectedIds.Count)
            );
        }).ToList();
    }

    public async Task SaveProductAccessAsync(long clientId, long companyId, SaveProductAccessRequest req)
    {
        await EnsureCompanyOwnedAsync(clientId, companyId);
        if (req.SubProductIds is null || req.Jurisdictions is null)
            throw new ArgumentException("Sub-products and jurisdictions are required.");
        var product = await db.InsuranceProducts
            .Include(p => p.SubProducts)
            .FirstOrDefaultAsync(p => p.Id == req.ProductId && p.IsActive)
            ?? throw new KeyNotFoundException("Product not found.");
        var validSubProductIds = product.SubProducts.Select(s => s.Id).ToHashSet();
        if (req.SubProductIds.Distinct().Any(id => !validSubProductIds.Contains(id)))
            throw new ArgumentException("One or more sub-products are invalid for the selected product.");
        if (req.Jurisdictions.GroupBy(j => j.StateCode, StringComparer.OrdinalIgnoreCase).Any(g => g.Count() > 1))
            throw new ArgumentException("Duplicate jurisdictions are not allowed.");
        var requestedCodes = req.Jurisdictions
            .Select(j => j.StateCode.Trim().ToUpperInvariant())
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        if (requestedCodes.Count > 0)
        {
            // SOTP-191: states for a US company, provinces for a Canadian one.
            var country = await db.ClientCompanies.Where(c => c.Id == companyId).Select(c => c.DomicileCountry).FirstOrDefaultAsync();
            var countryCode = ProductAccessRules.JurisdictionCountryCode(country);
            var knownCodes = (await db.Database
                .SqlQueryRaw<string>("SELECT Code AS [Value] FROM [State] WHERE CountryCode = {0}", countryCode)
                .ToListAsync())
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            if (!requestedCodes.IsSubsetOf(knownCodes))
                throw new ArgumentException("One or more jurisdictions are invalid.");
        }
        var access = await db.CompanyProductAccess
            .Include(a => a.SelectedSubProducts)
            .Include(a => a.Jurisdictions)
            .FirstOrDefaultAsync(a => a.CompanyId == companyId && a.ProductId == req.ProductId);

        if (access == null)
        {
            access = new CompanyProductAccess { CompanyId = companyId, ProductId = req.ProductId };
            db.CompanyProductAccess.Add(access);
            await db.SaveChangesAsync();
        }

        // Replace sub-products
        db.CompanyProductSubProducts.RemoveRange(access.SelectedSubProducts);
        foreach (var spId in req.SubProductIds)
            db.CompanyProductSubProducts.Add(new CompanyProductSubProduct { AccessId = access.Id, SubProductId = spId });

        // Replace jurisdictions
        db.CompanyProductJurisdictions.RemoveRange(access.Jurisdictions);
        foreach (var j in req.Jurisdictions)
            db.CompanyProductJurisdictions.Add(new CompanyProductJurisdiction
            {
                AccessId = access.Id,
                StateCode = j.StateCode.Trim().ToUpperInvariant(),
                StateName = j.StateName.Trim()
            });

        await db.SaveChangesAsync();
    }

    public async Task DeleteProductAccessAsync(long clientId, long companyId, long productId)
    {
        await EnsureCompanyOwnedAsync(clientId, companyId);
        var access = await db.CompanyProductAccess
            .FirstOrDefaultAsync(a => a.CompanyId == companyId && a.ProductId == productId)
            ?? throw new KeyNotFoundException("Product assignment not found.");
        db.CompanyProductAccess.Remove(access);
        await db.SaveChangesAsync();
    }

    private async Task EnsureCompanyOwnedAsync(long clientId, long companyId)
    {
        if (!await db.ClientCompanies.AnyAsync(c => c.Id == companyId && c.ClientId == clientId))
            throw new KeyNotFoundException("Company not found.");
    }

    // ── Mapping helpers ────────────────────────────────────────────────────────
    private static AddressDto? MapAddress(ClientAddress? a) => a == null ? null : new AddressDto(
        a.Id, a.AddressType, a.AddressLine1, a.AddressLine2,
        a.Country, a.State, a.City, a.County, a.ZipCode, a.Latitude, a.Longitude, a.IsManual, a.IsSameAsLegal);

    private static AddressDto? MapCompanyAddress(CompanyAddress? a) => a == null ? null : new AddressDto(
        a.Id, a.AddressType, a.AddressLine1, a.AddressLine2,
        a.Country, a.State, a.City, a.County, a.ZipCode, a.Latitude, a.Longitude, a.IsManual, a.IsSameAsLegal);

    private static ContactDto? MapContact(ClientContact? c) => c == null ? null : new ContactDto(
        c.Id, c.ContactType, c.Name, c.Suffix, c.Title, c.EmailId,
        c.TelephoneNumber, c.TelephoneNumberCc, c.Extension,
        c.AltTelephoneNumber, c.AltTelephoneNumberCc);

    private static ContactDto? MapCompanyContact(CompanyContact? c) => c == null ? null : new ContactDto(
        c.Id, c.ContactType, c.Name, c.Suffix, c.Title, c.EmailId,
        c.TelephoneNumber, c.TelephoneNumberCc, c.Extension,
        c.AltTelephoneNumber, c.AltTelephoneNumberCc);

    private static OfficeDto MapOffice(ClientOffice o) => new(
        o.Id, o.OfficeName, o.OfficeType,
        o.AddressLine1, o.AddressLine2, o.Country, o.State, o.City, o.County, o.ZipCode, o.Latitude, o.Longitude,
        o.ContactName, o.ContactSuffix, o.ContactTitle, o.ContactEmail,
        o.ContactPhone, o.ContactPhoneCc, o.ContactExt, o.ContactAltPhone, o.ContactAltPhoneCc,
        o.SecondaryContacts.OrderBy(s => s.SortOrder).Select(s => new ContactDto(
            s.Id, "Secondary", s.Name, s.Suffix, s.Title, s.EmailId,
            s.TelephoneNumber, s.TelephoneNumberCc, s.Extension,
            s.AltTelephoneNumber, s.AltTelephoneNumberCc)).ToList());

    private static CompanyDto MapCompany(ClientCompany co)
    {
        var legal   = co.Addresses.FirstOrDefault(a => a.AddressType == "Legal");
        var mailing = co.Addresses.FirstOrDefault(a => a.AddressType == "Mailing");
        var contact = co.Contacts.FirstOrDefault(ct => ct.ContactType == "Primary");
        var secondary = co.Contacts
            .Where(ct => ct.ContactType != "Primary")
            .OrderBy(ct => ct.ContactType)
            .Select(ct => MapCompanyContact(ct)!)
            .ToList();
        return new CompanyDto(
            co.Id, co.CompanyCode, co.CompanyName, co.Status,
            co.DomicileCountry, co.StateOfDomicile, co.NaicCode,
            co.EmailId, co.TelephoneNumber, co.TelephoneNumberCc, co.Extension,
            co.FederalTaxId, co.Url, co.BusinessDescription,
            co.LogoData != null ? Convert.ToBase64String(co.LogoData) : null,
            co.LogoContentType,
            MapCompanyAddress(legal),
            MapCompanyAddress(mailing),
            MapCompanyContact(contact),
            secondary,
            co.CreatedOn.ToString("MM-dd-yyyy"),
            co.UpdatedOn?.ToString("MM-dd-yyyy")
        );
    }
}
