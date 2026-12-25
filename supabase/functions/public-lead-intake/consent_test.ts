/// <reference lib="deno.ns" />
import { assertEquals } from "jsr:@std/assert";
import { shouldRunVendorMatching } from "./consent.ts";

Deno.test("public intake skips vendor matching without explicit consent", () => {
  assertEquals(shouldRunVendorMatching(false), false);
  assertEquals(shouldRunVendorMatching(undefined), false);
  assertEquals(shouldRunVendorMatching(null), false);
  assertEquals(shouldRunVendorMatching("true"), false);
});

Deno.test("public intake matches only after explicit boolean consent", () => {
  assertEquals(shouldRunVendorMatching(true), true);
});
