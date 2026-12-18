// =========================================================
// staff.js — لوحة الموظف: مواعيد مصلحته فقط
// =========================================================

let me = null;
let allBookings = [];
let activeTab = "all";

document.addEventListener("DOMContentLoaded", async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();
  if (!session) return (location.href = "staff-login.html");

  const { data: staff, error } = await supabaseClient.rpc("get_staff_context");

  if (error || !staff || staff.role !== "staff" || !staff.is_active || !staff.service_id) {
    await supabaseClient.auth.signOut();
    location.href = "staff-login.html";
    return;
  }

  me = staff;
  document.getElementById("whoText").innerHTML =
    `مرحبًا <b>${escapeHtmlStaff(me.full_name)}</b> — ${escapeHtmlStaff(me.service_name || "")}`;

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
    location.href = "staff-login.html";
  });

  document.getElementById("searchInput").addEventListener("input", renderTable);
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeTab = btn.dataset.tab;
      renderTable();
    });
  });

  await loadBookings();
});

async function loadBookings() {
  const { data, error } = await supabaseClient.rpc("get_staff_bookings_today");

  if (error) {
    console.error(error);
    return;
  }
  allBookings = data || [];
  renderTable();
}

function renderTable() {
  const tbody = document.getElementById("bookingsBody");
  const search = document.getElementById("searchInput").value.trim().toLowerCase();

  let rows = allBookings;
  if (activeTab !== "all") rows = rows.filter((b) => b.status === activeTab);
  if (search) {
    rows = rows.filter(
      (b) =>
        b.ticket_number.toLowerCase().includes(search) ||
        b.masked_cin.toLowerCase().includes(search) ||
        b.full_name.toLowerCase().includes(search)
    );
  }

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state">لا توجد مواعيد لعرضها.</div></td></tr>`;
    return;
  }

  tbody.innerHTML = rows
    .map((b) => {
      const label = STATUS_LABELS_STAFF[b.status];
      const canCheckIn = b.status === "confirmed" || b.status === "late";
      return `
      <tr>
        <td>${b.time_slot.slice(0, 5)}</td>
        <td>${escapeHtmlStaff(b.full_name)}</td>
        <td>${escapeHtmlStaff(b.masked_cin)}</td>
        <td>${escapeHtmlStaff(b.ticket_number)}</td>
        <td><span class="status-badge ${label.cls}">${label.text}</span></td>
        <td>
          <div class="row-actions">
            ${canCheckIn ? `<button class="btn-check" data-id="${b.id}">تسجيل الحضور</button>` : ""}
          </div>
        </td>
      </tr>`;
    })
    .join("");

  tbody.querySelectorAll(".btn-check").forEach((btn) => {
    btn.addEventListener("click", () => checkIn(btn.dataset.id));
  });
}

async function checkIn(bookingId) {
  const { data: checkedIn, error } = await supabaseClient.rpc("check_in_booking", {
    p_booking_id: bookingId,
  });

  if (error || !checkedIn) {
    alert("تعذر تسجيل الحضور، حاول مرة أخرى.");
    return;
  }
  await loadBookings();
}

const STATUS_LABELS_STAFF = {
  confirmed: { text: "مؤكد", cls: "status-confirmed" },
  late: { text: "متأخر", cls: "status-late" },
  attended: { text: "حضر", cls: "status-attended" },
  cancelled: { text: "ملغى", cls: "status-cancelled" },
};

function escapeHtmlStaff(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}