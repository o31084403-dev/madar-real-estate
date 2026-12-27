import {icon, escapeHTML as e, money, number, dateLabel, emptyState} from './ui.js';
export function stat(label, value, symbol) {
  return '<div class="stat"><div class="stat-icon">' + icon(symbol) + '</div><small>' + e(label) + '</small><strong>' + e(value) + '</strong></div>';
}
export function dashboard(items) {
  const published = items.filter(p => p.status === 'published').length;
  const sum = key => items.some(p => p[key] != null) ? items.reduce((total, p) => total + (Number(p[key]) || 0), 0) : null;
  const recent = [...items].sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0,5);
  return '<div class="stats">' + stat('إجمالي الإعلانات', number(items.length), 'building') +
    stat('الإعلانات المنشورة', number(published), 'eye') + stat('غير المنشورة', number(items.length-published), 'list') +
    stat('إجمالي العمولات', money(sum('commission')), 'wallet') + stat('تكاليف الإعلانات', money(sum('adCost')), 'chart') +
    '</div><div class="section-heading"><h2>أحدث الإعلانات</h2><button class="button primary" data-add>' + icon('plus') + ' إضافة إعلان</button></div>' + propertyTable(recent, false);
}
function action(name, id, label, symbol) {
  return '<button class="icon-button" type="button" data-' + name + '="' + e(id) + '" title="' + e(label) + '" aria-label="' + e(label) + '">' + icon(symbol) + '</button>';
}
export function propertyTable(items, full = true) {
  if (!items.length) return emptyState('لا توجد إعلانات', 'أضف إعلانًا جديدًا أو غيّر معايير البحث لعرض النتائج.', 'building',
    '<button class="button primary" data-add>' + icon('plus') + ' إضافة إعلان</button>');
  return '<div class="table-wrap"><table><thead><tr><th>رقم الإعلان</th><th>العقار</th><th>الموقع</th>' +
    (full ? '<th>السعر الحقيقي</th><th>النسبة</th><th>العمولة</th><th>تكلفة الإعلان</th>' : '<th>السعر المعروض</th>') +
    '<th>الحالة</th><th>تاريخ الإضافة</th><th>تاريخ النشر</th><th>الإجراءات</th></tr></thead><tbody>' +
    items.map(p => '<tr><td dir="ltr">' + e(p.reference) + '</td><td>' + e(p.type) + '</td><td>' + e(p.areaName) + '</td>' +
      (full ? '<td>' + money(p.realPrice) + '</td><td>' + (p.commissionRate == null ? '—' : number(p.commissionRate) + '٪') + '</td><td>' + money(p.commission) + '</td><td>' + money(p.adCost) + '</td>' : '<td>' + money(p.publicPrice) + '</td>') +
      '<td><span class="tag ' + (p.status === 'published' ? 'published' : 'draft') + '">' + (p.status === 'published' ? 'تم النشر' : 'لم يتم النشر') + '</span></td>' +
      '<td>' + dateLabel(p.createdAt) + '</td><td>' + dateLabel(p.publishedAt) + '</td><td><div class="table-actions">' +
      action('view',p.id,'عرض الإعلان','eye') + action('edit',p.id,'تعديل الإعلان','edit') +
      action('status',p.id,p.status === 'published' ? 'إلغاء النشر' : 'نشر الإعلان',p.status === 'published' ? 'down' : 'upload') +
      action('delete',p.id,'حذف الإعلان','trash') + '</div></td></tr>').join('') + '</tbody></table></div>';
}
