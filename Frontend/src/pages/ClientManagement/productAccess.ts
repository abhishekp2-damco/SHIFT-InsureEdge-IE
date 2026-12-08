// SOTP-177 / SOTP-191 / SOTP-198: rules for the Client Company Products screen.
import type { ProductAccessDto } from '../../types/ClientManagement';

export const JURISDICTION_MIN_ERROR = 'Minimum 1 Jurisdiction required';

/** States for a US company, provinces for a Canadian one (mirrors ProductAccessRules on the API). */
export function jurisdictionCountry(companyCountry?: string | null): { code: 'US' | 'CA'; label: 'States' | 'Provinces' } {
  return (companyCountry ?? '').trim().toLowerCase() === 'canada'
    ? { code: 'CA', label: 'Provinces' }
    : { code: 'US', label: 'States' };
}

export const hasSubProducts = (product: ProductAccessDto) => product.subProducts.length > 0;

/** A LOB with sub-products is selected when any sub-product is; one without is selected when saved. */
export function isLobSelected(product: ProductAccessDto): boolean {
  if (typeof product.isSelected === 'boolean') return product.isSelected;
  return hasSubProducts(product) && product.selectedSubProductCount > 0;
}

/** Footer totals across every tab (Personal, Commercial and Specialty). */
export function productTotals(products: ProductAccessDto[]): { lineOfBusiness: number; subProducts: number } {
  return {
    lineOfBusiness: products.filter(isLobSelected).length,
    subProducts: products.reduce((sum, p) => sum + p.selectedSubProductCount, 0),
  };
}
