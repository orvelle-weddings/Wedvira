/** Vendor matching is allowed only after an explicit customer opt-in. */
export function shouldRunVendorMatching(consent: unknown): boolean {
  return consent === true;
}
