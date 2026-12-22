import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { notificationIdempotencyKey, isAmbiguousWhatsAppFailure } from "./notification-idempotency.ts";

Deno.test("notification idempotency keys are stable per outbox job and channel", () => {
  assertEquals(notificationIdempotencyKey("job-1", "email"), "wedvira-notification/job-1/email");
  assertEquals(notificationIdempotencyKey("job-1", "email"), notificationIdempotencyKey("job-1", "email"));
  assertEquals(notificationIdempotencyKey("job-1", "email") === notificationIdempotencyKey("job-2", "email"), false);
});
Deno.test("ambiguous WhatsApp transport errors are detectable", () => {
  assertEquals(isAmbiguousWhatsAppFailure(new Error("network timeout")), true);
  assertEquals(isAmbiguousWhatsAppFailure("HTTP 400"), false);
});
