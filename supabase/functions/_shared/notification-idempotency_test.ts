import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { notificationIdempotencyKey, isAmbiguousWhatsAppFailure, withUncertainChannel, getPendingNotificationChannels } from "./notification-idempotency.ts";

Deno.test("notification idempotency keys are stable per outbox job and channel", () => {
  assertEquals(notificationIdempotencyKey("job-1", "email"), "wedvira-notification/job-1/email");
  assertEquals(notificationIdempotencyKey("job-1", "email"), notificationIdempotencyKey("job-1", "email"));
  assertEquals(notificationIdempotencyKey("job-1", "email") === notificationIdempotencyKey("job-2", "email"), false);
});
Deno.test("ambiguous WhatsApp transport errors are detectable", () => {
  assertEquals(isAmbiguousWhatsAppFailure(new Error("network timeout")), true);
  assertEquals(isAmbiguousWhatsAppFailure("HTTP 400"), false);
});

Deno.test("WhatsApp reservation is persisted as an uncertain channel before send", () => {
  const initial: Record<string, unknown> = { name: "test" };
  const payload = withUncertainChannel(initial, "whatsapp");
  assertEquals(payload._wedvira_uncertain_channels, ["whatsapp"]);
  const repeated = withUncertainChannel(payload, "whatsapp");
  assertEquals(repeated._wedvira_uncertain_channels, ["whatsapp"]);
  assertEquals(initial.name, "test");
});

Deno.test("WhatsApp ambiguous delivery is not retried after worker crash; other channels remain retryable", () => {
  assertEquals(getPendingNotificationChannels(["email", "whatsapp"], [], ["whatsapp"]), ["email"]);
  assertEquals(getPendingNotificationChannels(["email", "whatsapp"], ["email"], ["whatsapp"]), []);
  assertEquals(getPendingNotificationChannels(["email", "whatsapp"], ["email"], []), ["whatsapp"]);
});
