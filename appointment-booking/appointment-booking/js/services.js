// =========================================================
// services.js — جلب وعرض لائحة المصالح الإدارية المتاحة
// =========================================================

async function loadServices() {
  const grid = document.getElementById("servicesGrid");
  grid.innerHTML = `<p style="text-align:center;color:var(--muted)">جاري التحميل...</p>`;

  const { data, error } = await supabaseClient
    .from("services")
    .select("*")
    .eq("is_active", true)
    .order("name");

  if (error) {
    grid.innerHTML = `<p style="text-align:center;color:var(--danger)">تعذر تحميل المصالح، حاول مرة أخرى.</p>`;
    console.error(error);
    return;
  }

  if (!data || data.length === 0) {
    grid.innerHTML = `<p style="text-align:center;color:var(--muted)">لا توجد مصالح متاحة حاليا.</p>`;
    return;
  }

  grid.innerHTML = data.map(renderServiceCard).join("");
}

function renderServiceCard(service) {
  const actionHtml = service.requires_booking
    ? `<a href="booking.html?service=${service.id}" class="action book">احجز موعدك ←</a>`
    : `<span class="action direct">دخول مباشر — بدون حجز</span>`;

  return `
    <div class="service-card">
      <h3>${escapeHtmlService(service.name)}</h3>
      <p>${escapeHtmlService(service.description || "")}</p>
      ${actionHtml}
    </div>`;
}

function escapeHtmlService(value) {
  const div = document.createElement("div");
  div.textContent = String(value ?? "");
  return div.innerHTML;
}

document.addEventListener("DOMContentLoaded", loadServices);
