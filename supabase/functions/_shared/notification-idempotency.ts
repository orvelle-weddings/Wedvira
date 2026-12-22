export const notificationIdempotencyKey = (jobId: string, channel: string) => `wedvira-notification/${jobId}/${channel}`;

// WhatsApp Cloud API does not expose a request idempotency key for message sends.
// A transport exception leaves acceptance ambiguous, so this channel must not be
// automatically retried without reconciliation.
export const isAmbiguousWhatsAppFailure = (error: unknown) => error instanceof Error;

export const withUncertainChannel = (payload: Record<string, unknown>, channel: string) => {
  const existing = Array.isArray(payload._wedvira_uncertain_channels)
    ? payload._wedvira_uncertain_channels.filter((value): value is string => typeof value === "string")
    : [];
  return { ...payload, _wedvira_uncertain_channels: [...new Set([...existing, channel])] };
};

export const getPendingNotificationChannels = (requested: string[], delivered: string[], uncertain: string[]) =>
  requested.filter((channel) => !delivered.includes(channel) && !uncertain.includes(channel));
