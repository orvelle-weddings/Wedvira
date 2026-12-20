/// <reference lib="deno.ns" />
import { assertEquals } from "jsr:@std/assert";
import { requiresVendorSharingConsent } from "./consent.ts";

Deno.test("blocks matching when consent is false", () => {
  assertEquals(requiresVendorSharingConsent(false), true);
});

Deno.test("blocks matching when consent is missing or null", () => {
  assertEquals(requiresVendorSharingConsent(undefined), true);
  assertEquals(requiresVendorSharingConsent(null), true);
});

Deno.test("blocks non-boolean consent values", () => {
  assertEquals(requiresVendorSharingConsent("true"), true);
  assertEquals(requiresVendorSharingConsent(1), true);
});

Deno.test("allows matching only for explicit boolean true", () => {
  assertEquals(requiresVendorSharingConsent(true), false);
});
