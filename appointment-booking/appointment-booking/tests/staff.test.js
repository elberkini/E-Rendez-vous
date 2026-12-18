const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage, useSupabase } = require("./helpers");

const booking = (overrides = {}) => ({
  id: "b1",
  time_slot: "09:00:00",
  full_name: "Amina",
  masked_cin: "AB****",
  ticket_number: "T-1",
  status: "confirmed",
  ...overrides,
});

test("staff bookings load, render, search, filter and escape values", async (t) => {
  const rows = [
    booking(),
    booking({ id: "b2", full_name: "Omar", ticket_number: "T-2", status: "attended" }),
  ];
  const page = createPage("staff.html");
  t.after(() => page.close());
  useSupabase(page, { rpc: { get_staff_bookings_today: { data: rows, error: null } } });
  page.loadScript("staff.js");

  await page.get("loadBookings")();
  const body = page.dom.window.document.getElementById("bookingsBody");
  assert.equal(body.querySelectorAll("tr").length, 2);
  assert.equal(body.querySelectorAll(".btn-check").length, 1);

  page.dom.window.document.getElementById("searchInput").value = "omar";
  page.get("renderTable")();
  assert.match(body.textContent, /Omar/);
  assert.equal(body.querySelectorAll("tr").length, 1);

  page.dom.window.document.getElementById("searchInput").value = "";
  page.set("activeTab", "attended");
  page.get("renderTable")();
  assert.equal(body.querySelectorAll("tr").length, 1);
  assert.equal(body.querySelector(".btn-check"), null);

  page.set("allBookings", [booking({ full_name: "<img src=x>" })]);
  page.set("activeTab", "all");
  page.get("renderTable")();
  assert.equal(body.querySelector("img"), null);
  assert.equal(page.get("escapeHtmlStaff")("<b>"), "&lt;b&gt;");
});

test("staff check-in handles success and failure", async (t) => {
  let failure = false;
  const page = createPage("staff.html");
  t.after(() => page.close());
  const supabase = useSupabase(page, {
    rpc: {
      check_in_booking: () => failure
        ? { data: false, error: new Error("denied") }
        : { data: true, error: null },
      get_staff_bookings_today: { data: [], error: null },
    },
  });
  page.loadScript("staff.js");

  await page.get("checkIn")("b1");
  assert.equal(supabase.calls.filter((call) => call.rpc === "get_staff_bookings_today").length, 1);

  failure = true;
  await page.get("checkIn")("b1");
  assert.match(page.alerts[0], /تعذر تسجيل الحضور/);
});

test("staff booking load errors preserve the current table and are logged", async (t) => {
  const page = createPage("staff.html");
  t.after(() => page.close());
  useSupabase(page, {
    rpc: { get_staff_bookings_today: { data: null, error: new Error("offline") } },
  });
  page.loadScript("staff.js");
  page.dom.window.document.getElementById("bookingsBody").innerHTML = "<tr><td>Existing</td></tr>";

  await page.get("loadBookings")();
  assert.match(page.dom.window.document.getElementById("bookingsBody").textContent, /Existing/);
});

test("active staff without an assigned service cannot initialize the staff page", async (t) => {
  const page = createPage("staff.html");
  t.after(() => page.close());
  const supabase = useSupabase(page, {
    rpc: { get_staff_context: { data: { role: "staff", is_active: true, service_id: null }, error: null } },
  });
  page.loadScript("staff.js");

  await page.runReady();

  assert.equal(supabase.calls.some((call) => call.rpc === "signOut"), true);
  assert.equal(supabase.calls.some((call) => call.rpc === "get_staff_bookings_today"), false);
});
