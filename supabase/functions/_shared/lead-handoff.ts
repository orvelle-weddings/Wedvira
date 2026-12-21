export function canHandoffLead(input: {
  consentToShare: unknown;
  verificationStatus: unknown;
  isPublished: unknown;
  organizationStatus: unknown;
}): boolean {
  return input.consentToShare === true &&
    input.verificationStatus === "verified" &&
    input.isPublished === true &&
    input.organizationStatus === "active";
}

export function canVendorViewHandoff(input: {
  handoffStatus: unknown;
  consentToShare: unknown;
}): boolean {
  return input.handoffStatus === "active" && input.consentToShare === true;
}
