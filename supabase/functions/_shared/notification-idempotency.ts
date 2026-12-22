export const notificationIdempotencyKey = (jobId: string, channel: string) => `wedvira-notification/${jobId}/${channel}`;

// WhatsApp Cloud API does not expose a request idempotency key for message sends.
// A transport exception leaves acceptance ambiguous, so this channel must not be
// automatically retried without reconciliation.
export const isAmbiguousWhatsAppFailure = (error: unknown) => error instanceof Error;
