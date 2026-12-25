export const hmacSha256Hex = async (secret: string, message: string) => {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

export const constantTimeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return difference === 0;
};

export const isCapturedInrPayment = (payment: any) =>
  typeof payment?.order_id === "string" && payment.order_id.trim().length > 0 &&
  typeof payment?.id === "string" && payment.id.trim().length > 0 &&
  Number.isSafeInteger(payment?.amount) && payment.amount > 0 &&
  payment.currency === "INR";

export const matchesVerifiedCapturedPayment = (verified: any, paymentId: string, orderId: string, amountPaise: number) =>
  verified?.id === paymentId && verified?.order_id === orderId && verified?.status === "captured" &&
  verified?.amount === amountPaise && verified?.currency === "INR" && verified?.captured === true;
