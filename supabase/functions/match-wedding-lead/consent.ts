/**
 * Vendor matching is a disclosure operation. Only an explicit boolean true
 * authorizes matching; missing, null, false, and non-boolean values do not.
 */
export function requiresVendorSharingConsent(consent: unknown): boolean {
  return consent !== true;
}
