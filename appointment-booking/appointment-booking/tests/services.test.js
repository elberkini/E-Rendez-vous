const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage, useSupabase } = require("./helpers");

test("services load, render bookings and direct-access cards, and escape untrusted text", async (t) => {
  const page = createPage("services.html");
  t.after(() => page.close());
  useSupabase(page, {
    tables: {
      services: [
        { id: "s1", name: "<img src=x>", description: "Help", requires_booking: true, is_active: true },
        { id: "s2", name: "Walk-in", description: null, requires_booking: false, is_active: true },
      ],
    },
  });
  page.loadScript("services.js");

  await page.get("loadServices")();

  const grid = page.dom.window.document.getElementById("servicesGrid");
  assert.equal(grid.querySelectorAll(".service-card").length, 2);
  assert.equal(grid.querySelector("img"), null);
  assert.match(grid.textContent, /Direct|Walk-in/);
  assert.match(grid.innerHTML, /booking\.html\?service=s1/);
  assert.match(grid.textContent, /بدون حجز/);
});

test("services show a message when there are no rows or the request fails", async (t) => {
  const page = createPage("services.html");
  t.after(() => page.close());
  let fail = false;
  useSupabase(page, {
    queryResponder: (call) => call.table === "services" && fail
      ? { data: null, error: new Error("offline") }
      : null,
  });
  page.loadScript("services.js");

  await page.get("loadServices")();
  assert.match(page.dom.window.document.getElementById("servicesGrid").textContent, /لا توجد مصالح/);

  fail = true;
  await page.get("loadServices")();
  assert.match(page.dom.window.document.getElementById("servicesGrid").textContent, /تعذر تحميل المصالح/);
});

test("service card rendering and HTML escaping cover both access modes", (t) => {
  const page = createPage("services.html");
  t.after(() => page.close());
  page.loadScript("services.js");

  const render = page.get("renderServiceCard");
  assert.match(render({ id: "12", name: "Booked", description: "", requires_booking: true }), /booking\.html\?service=12/);
  assert.match(render({ id: "13", name: "Direct", description: null, requires_booking: false }), /دخول مباشر/);
  assert.equal(page.get("escapeHtmlService")("<script>"), "&lt;script&gt;");
});
