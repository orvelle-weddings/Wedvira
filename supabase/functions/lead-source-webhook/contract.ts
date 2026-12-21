export function normalizeLeadName(lead: Record<string, unknown>): string {
  const candidates = [lead.full_name, lead.name, lead.customer_name, lead.title];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const value = candidate.trim();
    if (value.length >= 2) return value.slice(0, 120);
  }
  return "";
}

export function hasExplicitContactConsent(lead: Record<string, unknown>): boolean {
  return lead.consent_to_contact === true || lead.wedvira_contact_consent === true;
}
