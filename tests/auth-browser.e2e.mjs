import assert from "node:assert/strict";
import { chromium } from "playwright";

const baseUrl = process.env.WEDVIRA_E2E_BASE_URL ?? "http://localhost:3001";
const mailpitUrl = process.env.WEDVIRA_E2E_MAILPIT_URL ?? "http://127.0.0.1:54324";
const password = "Local-E2E-Only-Password-2026!";
const browser = await chromium.launch({ headless: true });

async function confirmationUrlForLatestMessage() {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    const response = await fetch(`${mailpitUrl}/api/v1/messages?limit=20`);
    assert.equal(response.status, 200, "Mailpit API must be reachable");
    const payload = await response.json();
    const message = payload.messages?.[0];
    if (message?.ID) {
      const detailResponse = await fetch(`${mailpitUrl}/api/v1/message/${message.ID}`);
      assert.equal(detailResponse.status, 200, "confirmation email must be captured by local Mailpit");
      const detail = await detailResponse.json();
      const source = `${detail.HTML ?? ""}\n${detail.Text ?? ""}`;
      const match = source.match(/https?:[^\s"'<>]+(?:token_hash|\/auth\/v1\/verify)[^\s"'<>]*/i);
      if (match) return match[0].replaceAll("&amp;", "&").replaceAll("&#x3D;", "=");
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Timed out waiting for the local Supabase confirmation email in Mailpit");
}

async function signUpAndConfirm(page, email, fullName) {
  await page.goto(`${baseUrl}/signup`);
  await page.locator("#signup-name").fill(fullName);
  await page.locator("#signup-email").fill(email);
  await page.locator("#signup-password").fill(password);
  await page.getByRole("button", { name: /create account/i }).click();
  await page.getByText("Check your email for the confirmation link.", { exact: false }).waitFor({ timeout: 15_000 });
  const link = await confirmationUrlForLatestMessage();
  const confirmationLink = new URL(link);
  const requestedRedirect = confirmationLink.searchParams.get("redirect_to");
  const safeRedirect = requestedRedirect ? (() => {
    const parsed = new URL(requestedRedirect);
    return parsed.origin + parsed.pathname;
  })() : null;
  const callbackTrace = [];
  page.on("response", async (response) => {
    const responseUrl = new URL(response.url());
    if (responseUrl.pathname !== "/auth/callback") return;
    const headers = await response.allHeaders();
    const rawCookies = headers["set-cookie"] ?? "";
    const cookieNames = rawCookies.split(/,(?=\s*[^;,]+=)/)
      .map((entry) => entry.split("=")[0].trim())
      .filter(Boolean);
    const location = headers.location ? new URL(headers.location, responseUrl.origin) : null;
    callbackTrace.push({
      origin: responseUrl.origin,
      status: response.status(),
      location: location ? location.origin + location.pathname : null,
      cookieNames,
      responseHeaderNames: Object.keys(headers).filter((name) => ["location", "set-cookie", "cache-control"].includes(name)),
    });
  });
  await page.goto(link, { waitUntil: "networkidle" });
  await page.waitForURL((url) => url.pathname === "/my-weddings" || url.pathname === "/login", { timeout: 20_000 });
  const sessionCookies = (await page.context().cookies())
    .filter((cookie) => cookie.name.startsWith("sb-"))
    .map(({ name, domain, path, secure, sameSite }) => ({ name, domain, path, secure, sameSite }));
  assert.equal(
    new URL(page.url()).pathname,
    "/my-weddings",
    `email confirmation must establish the browser session and return to the app; final URL: ${new URL(page.url()).origin + new URL(page.url()).pathname}; confirmation host: ${confirmationLink.origin}; requested redirect: ${safeRedirect}; callback trace: ${JSON.stringify(callbackTrace)}; Supabase cookie metadata: ${JSON.stringify(sessionCookies)}`
  );
  console.log("AUTH_CALLBACK_DIAGNOSTICS " + JSON.stringify({ callbackTrace, sessionCookies }));
}

async function readDraft(page) {
  return page.evaluate(async () => {
    const response = await fetch("/api/customer-enquiry-draft", { cache: "no-store" });
    return { status: response.status, body: await response.json() };
  });
}

async function saveDraft(page, draft) {
  return page.evaluate(async (value) => {
    const response = await fetch("/api/customer-enquiry-draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ draft: value }),
    });
    return { status: response.status, body: await response.json() };
  }, draft);
}

try {
  const contextA = await browser.newContext();
  const pageA = await contextA.newPage();
  const emailA = `customer-a-${Date.now()}@wedvira-e2e.test`;
  await signUpAndConfirm(pageA, emailA, "Customer A E2E");

  const emptyA = await readDraft(pageA);
  assert.equal(emptyA.status, 200, "confirmed Customer A must reach the authenticated draft endpoint");
  assert.equal(emptyA.body.draft, null, "new Customer A starts without a draft");

  const draftA = { event_types: ["Engagement", "Wedding"], resume_marker: "customer-a" };
  const savedA = await saveDraft(pageA, draftA);
  assert.equal(savedA.status, 200, "Customer A can save their own draft");
  assert.equal(savedA.body.ok, true);

  await pageA.reload({ waitUntil: "networkidle" });
  const resumedA = await readDraft(pageA);
  assert.equal(resumedA.status, 200);
  assert.deepEqual(resumedA.body.draft.draft_data, draftA, "Customer A session and draft survive a browser reload");

  const contextB = await browser.newContext();
  const pageB = await contextB.newPage();
  const emailB = `customer-b-${Date.now()}@wedvira-e2e.test`;
  await signUpAndConfirm(pageB, emailB, "Customer B E2E");

  const isolatedB = await readDraft(pageB);
  assert.equal(isolatedB.status, 200);
  assert.equal(isolatedB.body.draft, null, "Customer B cannot read Customer A's saved draft");

  const draftB = { event_types: ["Reception"], resume_marker: "customer-b" };
  const savedB = await saveDraft(pageB, draftB);
  assert.equal(savedB.status, 200, "Customer B can save their own draft");

  const stillA = await readDraft(pageA);
  assert.deepEqual(stillA.body.draft.draft_data, draftA, "Customer B cannot overwrite Customer A's draft");
  const stillB = await readDraft(pageB);
  assert.deepEqual(stillB.body.draft.draft_data, draftB, "Customer B can resume only their own draft");

  // Verify the normal sign-in form also restores the Auth session after cookies are cleared.
  await contextA.clearCookies();
  await pageA.goto(`${baseUrl}/login`);
  await pageA.locator("#login-email").fill(emailA);
  await pageA.locator("#login-password").fill(password);
  await pageA.getByRole("button", { name: /sign in/i }).click();
  await pageA.waitForURL((url) => url.pathname === "/my-weddings", { timeout: 15_000 });
  const signedInAgain = await readDraft(pageA);
  assert.deepEqual(signedInAgain.body.draft.draft_data, draftA, "password login restores the correct customer-owned draft");

  // Verify the password-free sign-in option uses a real Supabase email link
  // and restores the same account without creating a new user.
  await contextA.clearCookies();
  await pageA.goto(`${baseUrl}/login`);
  await pageA.locator("#login-email").fill(emailA);
  await pageA.getByRole("button", { name: /email me a secure sign-in link/i }).click();
  await pageA.getByText("If an account exists for this email", { exact: false }).waitFor({ timeout: 15_000 });
  const magicLink = await confirmationUrlForLatestMessage();
  await pageA.goto(magicLink, { waitUntil: "networkidle" });
  await pageA.waitForURL((url) => url.pathname === "/my-weddings", { timeout: 20_000 });
  const magicSignedIn = await readDraft(pageA);
  assert.deepEqual(magicSignedIn.body.draft.draft_data, draftA, "magic-link login restores the existing customer-owned draft");

  console.log("PASS real GoTrue signup and email confirmation through local Mailpit");
  console.log("PASS Next.js Auth callback and browser cookie session");
  console.log("PASS authenticated session survives reload and password re-login");
  console.log("PASS password-free magic-link login through local Mailpit without creating a duplicate account");
  console.log("PASS Customer A save/resume and Customer B read/write isolation");
  await contextA.close();
  await contextB.close();
} finally {
  await browser.close();
}
