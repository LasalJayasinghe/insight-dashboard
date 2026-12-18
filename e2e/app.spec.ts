import { expect, test, type Page } from "@playwright/test";

/**
 * Runs against the dev server (`npm run dev`) with every API call mocked, so it needs neither the
 * .NET API nor a database. Override the URLs with E2E_BASE_URL / E2E_API_BASE_URL.
 */
const APP = (process.env.E2E_BASE_URL ?? "http://localhost:8080").replace(/\/+$/, "");
const API = (process.env.E2E_API_BASE_URL ?? "http://localhost:5000/api").replace(/\/+$/, "");
const API_PATH = new URL(API).pathname;

type Mock = { status?: number; json: unknown };

/** Answers every API request: listed ones from `routes` ("METHOD /path"), the rest with 503. */
async function mockApi(page: Page, routes: Record<string, Mock> = {}) {
  const calls: string[] = [];
  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const key = `${req.method()} ${new URL(req.url()).pathname.slice(API_PATH.length)}`;
    calls.push(key);
    const hit = routes[key];
    await route.fulfill(
      hit ? { status: hit.status ?? 200, json: hit.json } : { status: 503, json: { message: "not mocked" } },
    );
  });
  // No realtime prices in tests.
  await page.route(`${new URL(API).origin}/hubs/**`, (route) => route.abort());
  return calls;
}

const session = {
  token: "test-access-token",
  refreshToken: "test-refresh-token",
  firstName: "Test",
  lastName: "User",
};

test.describe("auth", () => {
  test("a signed-out visitor is sent to the sign-in page", async ({ page }) => {
    await mockApi(page);
    await page.goto(`${APP}/dashboard`);
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  });

  test("the form checks its fields before calling the API", async ({ page }) => {
    const calls = await mockApi(page);
    await page.goto(`${APP}/login`);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Username or Email is required")).toBeVisible();
    expect(calls.filter((c) => c.startsWith("POST /auth/login"))).toHaveLength(0);
  });

  test("a rejected login shows the server's message and stays signed out", async ({ page }) => {
    await mockApi(page, {
      "POST /auth/login": { status: 401, json: { message: "Invalid credentials" } },
    });
    await page.goto(`${APP}/login`);
    await page.locator("#username").fill("someone@example.com");
    await page.locator("#password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page.getByText("Invalid credentials")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    expect(await page.evaluate(() => localStorage.getItem("token"))).toBeNull();
  });

  test("a successful login stores the session and opens the dashboard", async ({ page }) => {
    await mockApi(page, { "POST /auth/login": { json: session } });
    await page.goto(`${APP}/login`);
    await page.locator("#username").fill("someone@example.com");
    await page.locator("#password").fill("correct-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    expect(await page.evaluate(() => localStorage.getItem("token"))).toBe(session.token);
  });

  test("signing out revokes the session on the server and clears this browser", async ({ page }) => {
    const calls = await mockApi(page, { "POST /auth/logout": { json: {} } });
    await page.goto(`${APP}/login`);
    await page.evaluate((s) => {
      localStorage.setItem("token", s.token);
      localStorage.setItem("refreshToken", s.refreshToken);
      localStorage.setItem("firstName", s.firstName);
      localStorage.setItem("lastName", s.lastName);
    }, session);

    await page.goto(`${APP}/dashboard`);
    await page.getByRole("button", { name: "Sign out" }).click();

    await expect(page).toHaveURL(/\/login/);
    expect(calls).toContain("POST /auth/logout");
    expect(await page.evaluate(() => localStorage.getItem("refreshToken"))).toBeNull();
  });
});
