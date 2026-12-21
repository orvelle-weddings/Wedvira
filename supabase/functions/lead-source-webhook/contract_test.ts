import { assertEquals } from "jsr:@std/assert";
import { hasExplicitContactConsent, normalizeLeadName, requiresLeadSetuSignature } from "./contract.ts";

Deno.test("LeadSetu documented title field is accepted as a final name fallback", () => {
  assertEquals(normalizeLeadName({ title: "Synthetic Test Lead" }), "Synthetic Test Lead");
});

Deno.test("existing explicit name fields take precedence over title", () => {
  assertEquals(normalizeLeadName({ name: "Primary Name", title: "CRM title" }), "Primary Name");
});

Deno.test("empty name aliases fall through to the next usable field", () => {
  assertEquals(normalizeLeadName({ full_name: " ", name: "Fallback Name" }), "Fallback Name");
});

Deno.test("name is trimmed and bounded", () => {
  assertEquals(normalizeLeadName({ title: "  A".padEnd(140, "x") }).length, 120);
});

Deno.test("contact consent requires an explicit boolean true", () => {
  assertEquals(hasExplicitContactConsent({ consent_to_contact: true }), true);
  assertEquals(hasExplicitContactConsent({ wedvira_contact_consent: true }), true);
  assertEquals(hasExplicitContactConsent({ consent_to_contact: "true" }), false);
  assertEquals(hasExplicitContactConsent({}), false);
});


Deno.test("LeadSetu adapter may authenticate with its provider-specific WEDVIRA key", () => {
  assertEquals(requiresLeadSetuSignature("leadsetu", null, true), false);
});

Deno.test("direct LeadSetu delivery still requires a signature when no adapter key was checked", () => {
  assertEquals(requiresLeadSetuSignature("leadsetu", null, false), true);
});

Deno.test("a signed direct LeadSetu request does not require adapter-key authentication", () => {
  assertEquals(requiresLeadSetuSignature("leadsetu", "sha256=verified", false), false);
  assertEquals(requiresLeadSetuSignature("neodove", null, false), false);
});
