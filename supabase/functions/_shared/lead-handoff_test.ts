/// <reference lib="deno.ns" />
import { assertEquals } from "jsr:@std/assert";
import { canHandoffLead, canVendorViewHandoff } from "./lead-handoff.ts";

Deno.test("handoff requires explicit sharing consent and an eligible vendor", () => {
  const eligible = { consentToShare: true, verificationStatus: "verified", isPublished: true, organizationStatus: "active" };
  assertEquals(canHandoffLead(eligible), true);
  assertEquals(canHandoffLead({ ...eligible, consentToShare: false }), false);
  assertEquals(canHandoffLead({ ...eligible, consentToShare: "true" }), false);
  assertEquals(canHandoffLead({ ...eligible, verificationStatus: "pending" }), false);
  assertEquals(canHandoffLead({ ...eligible, isPublished: false }), false);
  assertEquals(canHandoffLead({ ...eligible, organizationStatus: "suspended" }), false);
});

Deno.test("vendor visibility requires active handoff and current consent", () => {
  assertEquals(canVendorViewHandoff({ handoffStatus: "active", consentToShare: true }), true);
  assertEquals(canVendorViewHandoff({ handoffStatus: "revoked", consentToShare: true }), false);
  assertEquals(canVendorViewHandoff({ handoffStatus: "active", consentToShare: false }), false);
  assertEquals(canVendorViewHandoff({ handoffStatus: "active", consentToShare: null }), false);
});
