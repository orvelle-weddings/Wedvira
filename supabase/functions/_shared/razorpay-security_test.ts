import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { hmacSha256Hex, constantTimeEqual, isCapturedInrPayment, matchesVerifiedCapturedPayment } from "./razorpay-security.ts";

Deno.test("Razorpay webhook HMAC uses SHA-256", async () => {
  assertEquals(await hmacSha256Hex("key", "The quick brown fox jumps over the lazy dog"), "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8");
});
Deno.test("signature comparison rejects mismatched lengths and values", () => {
  assertEquals(constantTimeEqual("abc", "abc"), true);
  assertEquals(constantTimeEqual("abc", "abd"), false);
  assertEquals(constantTimeEqual("abc", "ab"), false);
});
Deno.test("captured payment requires an INR amount and order/payment IDs", () => {
  assertEquals(isCapturedInrPayment({ id: "pay_1", order_id: "order_1", amount: 100, currency: "INR" }), true);
  assertEquals(isCapturedInrPayment({ id: "pay_1", order_id: "order_1", amount: 100, currency: "USD" }), false);
  assertEquals(isCapturedInrPayment({ id: "pay_1", amount: 100, currency: "INR" }), false);
});
Deno.test("verified captured payment must match exact order, amount and currency", () => {
  const valid = { id: "pay_1", order_id: "order_1", status: "captured", amount: 10000, currency: "INR", captured: true };
  assertEquals(matchesVerifiedCapturedPayment(valid, "pay_1", "order_1", 10000), true);
  assertEquals(matchesVerifiedCapturedPayment({ ...valid, amount: 9999 }, "pay_1", "order_1", 10000), false);
  assertEquals(matchesVerifiedCapturedPayment({ ...valid, order_id: "order_2" }, "pay_1", "order_1", 10000), false);
  assertEquals(matchesVerifiedCapturedPayment({ ...valid, captured: false }, "pay_1", "order_1", 10000), false);
});

Deno.test("Razorpay captured payment rejects non-integer amounts and missing identifiers", () => {
  assertEquals(isCapturedInrPayment({ id: "pay_1", order_id: "order_1", amount: 100.5, currency: "INR" }), false);
  assertEquals(isCapturedInrPayment({ order_id: "order_1", amount: 100, currency: "INR" }), false);
  assertEquals(isCapturedInrPayment({ id: "pay_1", order_id: "order_1", amount: 100, currency: "USD" }), false);
});
Deno.test("Razorpay verification rejects mismatched payment ID and non-captured status", () => {
  const valid = { id: "pay_1", order_id: "order_1", status: "captured", amount: 10000, currency: "INR", captured: true };
  assertEquals(matchesVerifiedCapturedPayment(valid, "pay_other", "order_1", 10000), false);
  assertEquals(matchesVerifiedCapturedPayment({ ...valid, status: "authorized" }, "pay_1", "order_1", 10000), false);
});

Deno.test("Razorpay captured payment rejects zero, negative, unsafe, non-numeric amounts and blank IDs", () => {
  const valid = { id: "pay_1", order_id: "order_1", amount: 100, currency: "INR" };
  assertEquals(isCapturedInrPayment({ ...valid, amount: 0 }), false);
  assertEquals(isCapturedInrPayment({ ...valid, amount: -100 }), false);
  assertEquals(isCapturedInrPayment({ ...valid, amount: Number.MAX_SAFE_INTEGER + 1 }), false);
  assertEquals(isCapturedInrPayment({ ...valid, amount: "100" }), false);
  assertEquals(isCapturedInrPayment({ ...valid, id: "  " }), false);
  assertEquals(isCapturedInrPayment({ ...valid, order_id: "" }), false);
});
