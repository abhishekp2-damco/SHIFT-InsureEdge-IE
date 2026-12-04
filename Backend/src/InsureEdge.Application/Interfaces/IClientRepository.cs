// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
using InsureEdge.Application.DTOs.Client;
using InsureEdge.Application.DTOs.Group;

namespace InsureEdge.Application.Interfaces;

public interface IClientRepository
{
    Task<(List<ClientListItemDto> Items, int Total)> GetListAsync(long clientId, string? search, int page, int pageSize);
    Task<ClientDetailDto?> GetDetailAsync(long clientId);
    Task UpdateInfoAsync(long clientId, SaveClientInfoRequest req, long userId);
    Task SaveAddressAsync(long clientId, SaveAddressRequest req, long userId);
    Task SaveContactAsync(long clientId, SaveContactRequest req, long userId);
    Task SaveContactsAsync(long clientId, SaveContactsRequest req, long userId);
    Task<long> SaveOfficeAsync(long clientId, SaveOfficeRequest req, long userId);
    Task DeleteOfficeAsync(long clientId, long officeId);
    Task<long> SaveCompanyAsync(long clientId, SaveCompanyRequest req, long userId);
    Task DeleteCompanyAsync(long clientId, long companyId);
    Task SaveCompanyAddressAsync(long clientId, long companyId, SaveAddressRequest req);
    Task SaveCompanyContactAsync(long clientId, long companyId, SaveContactRequest req);
    Task<List<ProductAccessDto>> GetProductAccessAsync(long clientId, long companyId);
    Task SaveProductAccessAsync(long clientId, long companyId, SaveProductAccessRequest req);
    Task DeleteProductAccessAsync(long clientId, long companyId, long productId);
    Task<List<ProductDto>> GetAllProductsAsync();

    // SOTP-146: Assign Client Rights
    Task<ClientRightsDto> GetRightsAsync(long clientId);
    // Returns how many of the client's User Groups lost permissions to the new limit.
    Task<int> SaveRightsAsync(long clientId, List<ScreenPermissionSaveDto> permissions, long userId);
}
