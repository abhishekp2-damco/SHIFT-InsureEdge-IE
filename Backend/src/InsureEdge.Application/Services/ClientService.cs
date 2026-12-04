// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
using InsureEdge.Application.DTOs.Client;
using InsureEdge.Application.DTOs.Group;
using InsureEdge.Application.Interfaces;
using InsureEdge.Application.Validation;

namespace InsureEdge.Application.Services;

public class ClientService(IClientRepository repo, ICurrentTenantService tenant)
{
    public Task<(List<ClientListItemDto> Items, int Total)> GetListAsync(string? search, int page, int pageSize)
        => repo.GetListAsync(tenant.ClientId, search, page, pageSize);

    public Task<ClientDetailDto?> GetDetailAsync()
        => repo.GetDetailAsync(tenant.ClientId);

    public Task<ClientDetailDto?> GetDetailByIdAsync(long id)
        => repo.GetDetailAsync(id);

    public Task UpdateInfoAsync(SaveClientInfoRequest req)
        => repo.UpdateInfoAsync(tenant.ClientId, req, tenant.UserId);

    public Task SaveAddressAsync(SaveAddressRequest req)
        => repo.SaveAddressAsync(tenant.ClientId, req, tenant.UserId);

    public Task SaveContactAsync(SaveContactRequest req)
        => repo.SaveContactAsync(tenant.ClientId, req, tenant.UserId);

    public Task SaveContactsAsync(SaveContactsRequest req)
        => repo.SaveContactsAsync(tenant.ClientId, req, tenant.UserId);

    public Task<long> SaveOfficeAsync(SaveOfficeRequest req)
        => repo.SaveOfficeAsync(tenant.ClientId, req, tenant.UserId);

    public Task DeleteOfficeAsync(long officeId)
        => repo.DeleteOfficeAsync(tenant.ClientId, officeId);

    public Task<long> SaveCompanyAsync(SaveCompanyRequest req)
        => repo.SaveCompanyAsync(tenant.ClientId, req, tenant.UserId);

    public Task DeleteCompanyAsync(long companyId)
        => repo.DeleteCompanyAsync(tenant.ClientId, companyId);

    public Task SaveCompanyAddressAsync(long companyId, SaveAddressRequest req)
        => repo.SaveCompanyAddressAsync(tenant.ClientId, companyId, req);

    public Task SaveCompanyContactAsync(long companyId, SaveContactRequest req)
        => repo.SaveCompanyContactAsync(tenant.ClientId, companyId, req);

    public Task<List<ProductAccessDto>> GetProductAccessAsync(long companyId)
        => repo.GetProductAccessAsync(tenant.ClientId, companyId);

    public Task SaveProductAccessAsync(long companyId, SaveProductAccessRequest req)
        => repo.SaveProductAccessAsync(tenant.ClientId, companyId, req);

    public Task DeleteProductAccessAsync(long companyId, long productId)
        => repo.DeleteProductAccessAsync(tenant.ClientId, companyId, productId);

    public Task<List<ProductDto>> GetAllProductsAsync()
        => repo.GetAllProductsAsync();

    // SOTP-146: Assign Client Rights. Full module/screen list with this client's grants merged in.
    public Task<ClientRightsDto> GetRightsAsync()
        => repo.GetRightsAsync(tenant.ClientId);

    // Full replace: screens left out (or sent with every flag false) end up with no access, and the
    // client's User Groups are cut down to match (see ClientRightsLimit).
    // Returns the first validation error, or the number of User Groups that lost permissions.
    public async Task<(string? Error, int GroupsUpdated)> SaveRightsAsync(SaveClientRightsRequest req)
    {
        if (ClientValidator.ValidateRights(req) is { } error) return (error, 0);
        var groupsUpdated = await repo.SaveRightsAsync(tenant.ClientId, req.Permissions, tenant.UserId);
        return (null, groupsUpdated);
    }
}
