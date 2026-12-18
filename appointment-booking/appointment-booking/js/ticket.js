// =========================================================
// ticket.js — استرجاع بيانات التذكرة وعرضها
// =========================================================

const AR_MONTHS = [
  "يناير","فبراير","مارس","أبريل","ماي","يونيو",
  "يوليوز","غشت","شتنبر","أكتوبر","نونبر","دجنبر",
];

const STATUS_LABELS = {
  confirmed: { text: "مؤكد", cls: "status-confirmed" },
  late:      { text: "متأخر", cls: "status-late" },
  attended:  { text: "تم الحضور", cls: "status-attended" },
  cancelled: { text: "ملغى", cls: "status-cancelled" },
};

document.addEventListener("DOMContentLoaded", loadTicket);

async function loadTicket() {
  // Le hash (#ticket=...&secret=...) survit aux redirections « clean URLs ».
  // Repli sur la query string (?ticket=...) pour les anciens liens.
  const params = new URLSearchParams(location.hash.slice(1) || location.search);
  const ticketNumber = params.get("ticket");
  const ticketSecret = params.get("secret");
  const wrap = document.getElementById("ticketWrap");

  if (!ticketNumber || !ticketSecret) {
    wrap.innerHTML = `<p class="empty-state">لم يتم العثور على التذكرة.</p>`;
    return;
  }

  const { data: booking, error } = await supabaseClient.rpc("get_ticket", {
    p_ticket_number: ticketNumber,
    p_ticket_secret: ticketSecret,
  });

  if (error || !booking) {
    wrap.innerHTML = `<p class="empty-state">لم يتم العثور على التذكرة.</p>`;
    return;
  }

  renderTicket(booking);
}

function renderTicket(b) {
  const wrap = document.getElementById("ticketWrap");
  const date = new Date(b.appt_date + "T00:00:00");
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const dateLabel = `${day}/${month}/${date.getFullYear()}`;
  const timeLabel = b.time_slot.slice(0, 5);
  const maskedCin = b.masked_cin;
  const status = STATUS_LABELS[b.status] || STATUS_LABELS.confirmed;

  wrap.innerHTML = `
    <div class="card">
      <h1>تذكرة الموعد</h1>
      <div class="ticket-row"><span>المصلحة</span><b>${escapeHtml(b.service_name || "")}</b></div>
      <div class="ticket-row"><span>الاسم الكامل</span><b>${escapeHtml(b.full_name)}</b></div>
      <div class="ticket-row"><span>رقم البطاقة الوطنية</span><b>${maskedCin}</b></div>
      <div class="ticket-row"><span>التاريخ</span><b>${dateLabel}</b></div>
      <div class="ticket-row"><span>الوقت</span><b>${timeLabel}</b></div>
      <div class="ticket-row"><span>الحالة</span><span class="status-badge ${status.cls}">${status.text}</span></div>

      <div class="ticket-number">${b.ticket_number}</div>

      ${
        b.status === "cancelled"
          ? `<div class="alert alert-danger">تم إلغاء هذه التذكرة تلقائيًا بسبب تجاوز مدة الانتظار المسموحة.</div>`
          : `<div class="alert alert-warning">
              ⚠️ تنبيه: أي تأخير يتجاوز 20 دقيقة بعد الساعة ${timeLabel} سيؤدي إلى تصنيف التذكرة كـ«متأخر»،
              وأي تأخير يتجاوز ساعة كاملة سيؤدي إلى إلغائها تلقائيًا.
            </div>`
      }

      <button class="btn btn-primary btn-block" onclick="window.print()">طباعة التذكرة</button>
    </div>`;
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}