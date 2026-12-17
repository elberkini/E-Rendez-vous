const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage, useSupabase, waitForDom } = require("./helpers");

test("Supabase client initializes with the configured auth options", (t) => {
  const page = createPage("services.html");
  t.after(() => page.close());
  let config;
  page.dom.window.supabase = {
    createClient(url, key, options) {
      config = { url, key, options };
      return { connected: true };
    },
  };
  page.loadScript("supabaseClient.js");

  assert.equal(page.get("supabaseClient").connected, true);
  assert.match(config.url, /^https:\/\/.+\.supabase\.co$/);
  assert.equal(config.options.auth.persistSession, true);
  assert.equal(config.options.auth.autoRefreshToken, true);
  assert.equal(config.options.auth.detectSessionInUrl, true);
});

test("staff signup is disabled and the notice is revealed", async (t) => {
  const page = createPage("staff-signup.html");
  t.after(() => page.close());
  page.loadScript("staff-signup.js");
  await page.runReady();

  assert.equal(page.dom.window.document.getElementById("signupForm"), null);
  assert.equal(page.dom.window.document.getElementById("signupDisabledMessage").style.display, "block");
});

test("language selector translates current and dynamically inserted content", async (t) => {
  const page = createPage("index.html");
  t.after(() => page.close());
  page.loadScript("i18n.js");
  const win = page.dom.window;
  const select = win.document.getElementById("siteLanguage");

  assert.equal(win.document.documentElement.lang, "ar");
  select.value = "fr";
  select.dispatchEvent(new win.Event("change"));
  assert.equal(win.document.documentElement.lang, "fr");
  assert.equal(win.document.documentElement.dir, "ltr");
  assert.equal(win.localStorage.getItem("site-language"), "fr");
  assert.match(win.document.body.textContent, /Cliquez ici pour choisir un service/);

  const dynamicText = win.document.createElement("p");
  dynamicText.textContent = "تذكرة الموعد";
  win.document.body.append(dynamicText);
  await waitForDom();
  assert.equal(dynamicText.textContent, "Ticket de rendez-vous");

  select.value = "ar";
  select.dispatchEvent(new win.Event("change"));
  assert.equal(win.document.documentElement.dir, "rtl");
  assert.equal(win.localStorage.getItem("site-language"), "ar");
});

test("service page initial event invokes the services loader", async (t) => {
  const page = createPage("services.html");
  t.after(() => page.close());
  const supabase = useSupabase(page, {
    tables: { services: [{ id: "a", name: "One", description: "", requires_booking: false, is_active: true }] },
  });
  page.loadScript("services.js");
  await page.runReady();
  assert.equal(supabase.calls.some((call) => call.table === "services"), true);
});
