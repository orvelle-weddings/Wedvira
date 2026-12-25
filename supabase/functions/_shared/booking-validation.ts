export const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export const isVendorBookingDecision = (value: string) => value === "confirm" || value === "decline";
export const isBookingAction = (value: string) => ["customer_cancel", "vendor_start", "vendor_complete"].includes(value);
