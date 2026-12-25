import { assertEquals } from "jsr:@std/assert";
import { getConversionBlockReason } from "./eligibility.ts";

const valid = {
  consentToShare: true,
  consentToContact: true,
  status: "qualified",
  currencyCode: "INR",
  leadEmail: "customer@example.com",
  customerEmail: "customer@example.com",
  customerEmailVerified: true,
};

Deno.test("allows only a qualified, consented INR lead linked to the verified same email", () => {
  assertEquals(getConversionBlockReason(valid), null);
});

Deno.test("normalizes email case and surrounding whitespace", () => {
  assertEquals(getConversionBlockReason({ ...valid, leadEmail: " Customer@Example.com ", customerEmail: "customer@example.com " }), null);
});

Deno.test("blocks missing vendor-sharing consent", () => {
  assertEquals(getConversionBlockReason({ ...valid, consentToShare: false }), "sharing_consent_required");
});

Deno.test("blocks missing contact consent", () => {
  assertEquals(getConversionBlockReason({ ...valid, consentToContact: false }), "contact_consent_required");
});

Deno.test("blocks leads that are not qualified", () => {
  assertEquals(getConversionBlockReason({ ...valid, status: "new" }), "lead_must_be_qualified");
});

Deno.test("blocks non-INR currency rather than silently converting", () => {
  assertEquals(getConversionBlockReason({ ...valid, currencyCode: "USD" }), "unsupported_currency");
});

Deno.test("blocks unverified or missing customer email", () => {
  assertEquals(getConversionBlockReason({ ...valid, customerEmailVerified: false }), "verified_customer_email_required");
  assertEquals(getConversionBlockReason({ ...valid, customerEmail: null }), "verified_customer_email_required");
});

Deno.test("blocks a verified account whose email does not match the lead", () => {
  assertEquals(getConversionBlockReason({ ...valid, customerEmail: "different@example.com" }), "customer_email_mismatch");
});
