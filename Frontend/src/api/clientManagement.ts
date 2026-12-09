// AI_GENERATED | HUMAN_VALIDATION_REQUIRED
import api from './client';
import type {
  ClientDetail,
  ClientListItem,
  SaveClientInfoRequest,
  SaveAddressRequest,
  SaveContactRequest,
  SaveContactsRequest,
  SaveOfficeRequest,
  SaveCompanyRequest,
  ProductAccessDto,
  ProductDto,
  SaveProductAccessRequest,
} from '../types/ClientManagement';
import type { ScreenPermissionDto, ScreenPermissionSaveDto } from '../types/Group';

/** SOTP-146. configured = false: never saved, so the client's User Groups are not limited yet.
 *  groupsUpdated (save only): how many User Groups lost permissions to the new Client Rights. */
export interface ClientRightsResponse {
  configured: boolean;
  rights: ScreenPermissionDto[];
  groupsUpdated: number;
}

// Accepts the earlier plain-list response too (an API built before the limit existed), so the
// page never crashes on a shape mismatch while API and frontend are out of step.
export function toClientRights(data: unknown): ClientRightsResponse {
  if (Array.isArray(data)) return { configured: true, rights: data as ScreenPermissionDto[], groupsUpdated: 0 };
  const body = (data ?? {}) as Partial<ClientRightsResponse>;
  return {
    configured: Boolean(body.configured),
    rights: Array.isArray(body.rights) ? body.rights : [],
    groupsUpdated: typeof body.groupsUpdated === 'number' ? body.groupsUpdated : 0,
  };
}

export const clientManagementApi = {
  // List (platform admin)
  getList: (search?: string, page = 1, pageSize = 20) =>
    api.get<{ items: ClientListItem[]; total: number; page: number; pageSize: number }>(
      '/clients', { params: { search, page, pageSize } }
    ).then(r => r.data),

  // Current tenant's full profile
  getMyDetail: () =>
    api.get<ClientDetail>('/clients/me').then(r => r.data),

  // Specific client
  getById: (id: number) =>
    api.get<ClientDetail>(`/clients/${id}`).then(r => r.data),

  // Update primary info
  updateInfo: (req: SaveClientInfoRequest) =>
    api.patch('/clients/me/info', req),

  // Address (Legal or Mailing)
  saveAddress: (req: SaveAddressRequest) =>
    api.put('/clients/me/address', req),

  // Primary contact
  saveContact: (req: SaveContactRequest) =>
    api.put('/clients/me/contact', req),

  // Primary + secondary contacts (secondaries replaced wholesale)
  saveContacts: (req: SaveContactsRequest) =>
    api.put('/clients/me/contacts', req),

  // Offices
  saveOffice: (req: SaveOfficeRequest) =>
    api.post<{ id: number }>('/clients/me/offices', req).then(r => r.data),

  deleteOffice: (officeId: number) =>
    api.delete(`/clients/me/offices/${officeId}`),

  // Companies
  saveCompany: (req: SaveCompanyRequest) =>
    api.post<{ id: number }>('/clients/me/companies', req).then(r => r.data),

  deleteCompany: (companyId: number) =>
    api.delete(`/clients/me/companies/${companyId}`),

  saveCompanyAddress: (companyId: number, req: SaveAddressRequest) =>
    api.put(`/clients/me/companies/${companyId}/address`, req),

  saveCompanyContact: (companyId: number, req: SaveContactRequest) =>
    api.put(`/clients/me/companies/${companyId}/contact`, req),

  // Products
  getProductAccess: (companyId: number) =>
    api.get<ProductAccessDto[]>(`/clients/me/companies/${companyId}/products`).then(r => r.data),

  saveProductAccess: (companyId: number, req: SaveProductAccessRequest) =>
    api.put(`/clients/me/companies/${companyId}/products`, req),

  deleteProductAccess: (companyId: number, productId: number) =>
    api.delete(`/clients/me/companies/${companyId}/products/${productId}`),

  // SOTP-191: states for a US company, provinces for a Canadian one.
  getJurisdictionStates: (countryCode: 'US' | 'CA' = 'US') =>
    api.get<Array<{ code: string; name: string }>>('/reference/states', { params: { country_code: countryCode } }).then(r => r.data),

  // SOTP-146: Assign Client Rights. Every module/sub-module with the client's grant merged in.
  getRights: () =>
    api.get<ClientRightsResponse>('/clients/me/rights').then(r => toClientRights(r.data)),

  // Full replace; also cuts the client's User Groups down to the new rights. Returns the saved rights.
  saveRights: (permissions: ScreenPermissionSaveDto[]) =>
    api.put<ClientRightsResponse>('/clients/me/rights', { permissions }).then(r => toClientRights(r.data)),

  getAllProducts: () =>
    api.get<ProductDto[]>('/clients/reference/products').then(r => r.data),
};
