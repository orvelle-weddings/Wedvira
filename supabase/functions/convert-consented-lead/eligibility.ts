export type ConversionEligibilityInput = {
  consentToShare: boolean;
  consentToContact: boolean;
  status: string;
  currencyCode: string;
  leadEmail: string | null;
  customerEmail: string | null;
  customerEmailVerified: boolean;
};

export type ConversionBlockReason =
  | "sharing_consent_required"
  | "contact_consent_required"
  | "lead_must_be_qualified"
  | "unsupported_currency"
  | "verified_customer_email_required"
  | "customer_email_mismatch";

export function getConversionBlockReason(input: ConversionEligibilityInput): ConversionBlockReason | null {
  if (input.consentToShare !== true) return "sharing_consent_required";
  if (input.consentToContact !== true) return "contact_consent_required";
  if (input.status !== "qualified") return "lead_must_be_qualified";
  if (input.currencyCode.trim().toUpperCase() !== "INR") return "unsupported_currency";
  const leadEmail = input.leadEmail?.trim().toLowerCase() ?? "";
  const customerEmail = input.customerEmail?.trim().toLowerCase() ?? "";
  if (!input.customerEmailVerified || !leadEmail || !customerEmail) return "verified_customer_email_required";
  if (leadEmail !== customerEmail) return "customer_email_mismatch";
  return null;
}
