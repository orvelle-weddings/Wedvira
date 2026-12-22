import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { isUuid, isVendorBookingDecision, isBookingAction } from "./booking-validation.ts";

Deno.test("booking identifier accepts UUID and rejects malformed values", () => {
  assertEquals(isUuid("41000000-0000-4000-8000-000000000001"), true);
  assertEquals(isUuid("not-a-uuid"), false);
  assertEquals(isUuid("41000000-0000-0000-0000-000000000001"), false);
});
Deno.test("vendor booking decisions are allow-listed", () => {
  assertEquals(isVendorBookingDecision("confirm"), true);
  assertEquals(isVendorBookingDecision("decline"), true);
  assertEquals(isVendorBookingDecision("cancel"), false);
  assertEquals(isVendorBookingDecision("admin_confirm"), false);
});
Deno.test("booking status actions are allow-listed", () => {
  assertEquals(isBookingAction("customer_cancel"), true);
  assertEquals(isBookingAction("vendor_start"), true);
  assertEquals(isBookingAction("vendor_complete"), true);
  assertEquals(isBookingAction("vendor_delete"), false);
});

Deno.test("booking validators reject empty, null-like and unsupported transition inputs", () => {
  assertEquals(isUuid(""), false);
  assertEquals(isUuid("00000000-0000-0000-0000-000000000000"), false);
  assertEquals(isVendorBookingDecision(""), false);
  assertEquals(isBookingAction("admin_cancel"), false);
});
