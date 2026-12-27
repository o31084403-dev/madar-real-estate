const paths = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  building: '<path d="M3 21h18M5 21V9l7-4v16M12 21V3l7 4v14M8 11v2m0 3v2m7-10v2m0 3v2m0 3v2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8Z"/>',
  sliders: '<path d="M4 7h9m4 0h3M4 17h3m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  area: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  bed: '<path d="M3 19V7m18 12v-7H3m2 0V8h6a3 3 0 0 1 3 3v1m0-3h4a3 3 0 0 1 3 3"/>',
  bath: '<path d="M3 12h18v2a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Zm3 0V5a2 2 0 0 1 4 0M8 19l-1 2m9-2 1 2"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  edit: '<path d="m4 20 4-1 12-12-3-3L5 16Z M15 6l3 3"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 14H7L6 7m4 4v6m4-6v6"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  down: '<path d="M12 3v13m-5-5 5 5 5-5M4 18v3h16v-3"/>',
  chart: '<path d="M4 20h16M7 17v-5m5 5V5m5 12V9"/>',
  wallet: '<path d="M20 8H5a2 2 0 0 1 0-4h13v4m2 0v11H5a2 2 0 0 1-2-2V6m17 6h-5a2 2 0 0 0 0 4h5"/>',
  settings: '<path d="M12 3 14 5l3-.2.9 2.8 2.4 1.6-1 2.8 1 2.8-2.4 1.6-.9 2.8-3-.2-2 2-2-2-3 .2-.9-2.8-2.4-1.6 1-2.8-1-2.8 2.4-1.6L7 4.8l3 .2Z"/><circle cx="12" cy="12" r="3"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  chat: '<path d="M21 11a9 9 0 0 1-9 9 10 10 0 0 1-4-.9L3 21l1.6-4.7A9 9 0 1 1 21 11Z"/>',
  spark: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h2m-2 6h2m-2 6h2"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>'
};
export function icon(name) {
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (paths[name] || '') + '</svg>';
}
export function escapeHTML(value = '') {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
export const money = n => n == null || n === '' ? '—' : new Intl.NumberFormat('ar-EG', {maximumFractionDigits: 2}).format(Number(n) || 0) + ' ج.م';
export const number = n => n == null || n === '' ? '—' : new Intl.NumberFormat('ar-EG', {maximumFractionDigits: 2}).format(Number(n) || 0);
export function dateLabel(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('ar-EG', {year:'numeric', month:'short', day:'numeric'}).format(date);
}
export function imageURL(value) {
  if (typeof value !== 'string') return '';
  if (/^data:image\/(png|jpeg|webp|gif);base64,/i.test(value)) return value;
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
}
let toastTimer;
export function toast(message, error = false) {
  const el = document.querySelector('#toast');
  el.textContent = message; el.className = 'toast visible' + (error ? ' error' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.className = 'toast', 3500);
}
export function modal(title, content, footer = '') {
  const el = document.querySelector('#modal');
  if (el.open) el.close();
  el.innerHTML = '<div class="modal-head"><h2 id="modal-title">' + escapeHTML(title) + '</h2><button type="button" class="icon-button" data-close aria-label="إغلاق">' + icon('close') + '</button></div><div class="modal-body">' + content + '</div>' + (footer ? '<div class="modal-footer">' + footer + '</div>' : '');
  el.querySelector('[data-close]').onclick = () => el.close();
  el.showModal();
  return el;
}
export function confirmAction(title, message, label = 'تأكيد') {
  return new Promise(resolve => {
    const el = modal(title, '<p class="detail-text">' + escapeHTML(message) + '</p>', '<button class="button danger" data-confirm>' + escapeHTML(label) + '</button><button class="button secondary" data-cancel>إلغاء</button>');
    let confirmed = false;
    el.querySelector('[data-confirm]').onclick = () => { confirmed = true; el.close(); };
    el.querySelector('[data-cancel]').onclick = () => el.close();
    el.addEventListener('close', () => resolve(confirmed), {once:true});
  });
}
export function field(label, name, value = '', type = 'text', extra = '') {
  return '<label class="field"><span>' + escapeHTML(label) + '</span><input name="' + escapeHTML(name) + '" type="' + type + '" value="' + escapeHTML(value) + '" ' + extra + '></label>';
}
export function selectField(label, name, values, selected = '', placeholder = 'الكل') {
  return '<label class="field"><span>' + escapeHTML(label) + '</span><select name="' + escapeHTML(name) + '"><option value="">' + escapeHTML(placeholder) + '</option>' + values.map(v => '<option value="' + escapeHTML(v) + '"' + (String(v) === String(selected) ? ' selected' : '') + '>' + escapeHTML(v) + '</option>').join('') + '</select></label>';
}
export function emptyState(title, description, symbol = 'building', action = '') {
  return '<div class="empty"><div><div class="empty-icon">' + icon(symbol) + '</div><h3>' + escapeHTML(title) + '</h3><p>' + escapeHTML(description) + '</p>' + action + '</div></div>';
}
