const test = require("node:test");
const assert = require("node:assert/strict");
const { createPage, useSupabase } = require("./helpers");

test("ticket lookup handles missing or invalid credentials", async (t) => {
  const page = createPage("ticket.html");
  t.after(() => page.close());
  const supabase = useSupabase(page, {
    rpc: { get_ticket: { data: null, error: new Error("not found") } },
  });
  page.loadScript("ticket.js");

  await page.get("loadTicket")();
  assert.match(page.dom.window.document.getElementById("ticketWrap").textContent, /لم يتم العثور/);
  assert.equal(supabase.calls.some((call) => call.rpc === "get_ticket"), false);
});

test("ticket rendering formats values, labels statuses and escapes user content", (t) => {
  const page = createPage("ticket.html");
  t.after(() => page.close());
  page.loadScript("ticket.js");
  const render = page.get("renderTicket");
  const wrap = page.dom.window.document.getElementById("ticketWrap");

  render({
    appt_date: "2026-12-20",
    time_slot: "09:15:00",
    service_name: "<img src=x>",
    full_name: "<script>alert(1)</script>",
    masked_cin: "AB****",
    status: "cancelled",
    ticket_number: "T-100",
  });
  assert.equal(wrap.querySelector("img, script"), null);
  assert.match(wrap.textContent, /T-100/);
  assert.match(wrap.textContent, /ملغى/);
  assert.match(wrap.textContent, /تم إلغاء هذه التذكرة/);
  assert.equal(page.get("escapeHtml")("<b>"), "&lt;b&gt;");

  render({
    appt_date: "2026-12-21",
    time_slot: "10:00:00",
    service_name: "Registry",
    full_name: "Amina",
    masked_cin: "AB****",
    status: "confirmed",
    ticket_number: "T-101",
  });
  assert.match(wrap.textContent, /تنبيه/);
});

test("ticket lookup renders a valid ticket returned by Supabase", async (t) => {
  const booking = {
    appt_date: "2026-12-20",
    time_slot: "09:00:00",
    service_name: "Registry",
    full_name: "Amina",
    masked_cin: "AB****",
    status: "attended",
    ticket_number: "T-200",
  };
  const page = createPage("ticket.html", "?ticket=T-200&secret=secret");
  t.after(() => page.close());
  const supabase = useSupabase(page, {
    rpc: { get_ticket: { data: booking, error: null } },
  });
  page.loadScript("ticket.js");

  await page.get("loadTicket")();
  assert.match(page.dom.window.document.getElementById("ticketWrap").textContent, /T-200/);
  const args = supabase.calls.find((call) => call.rpc === "get_ticket").args;
  assert.equal(args.p_ticket_number, "T-200");
  assert.equal(args.p_ticket_secret, "secret");
});
