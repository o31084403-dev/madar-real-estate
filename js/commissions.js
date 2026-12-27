import {icon, escapeHTML as e, money, number, dateLabel, field, emptyState} from './ui.js';
import {stat} from './dashboard.js';
export function commissionView(items, filters = {}) {
  const rows = items.filter(p => (!filters.reference || p.reference.toLowerCase().includes(filters.reference.toLowerCase())) &&
    (!filters.from || p.createdAt.slice(0,10) >= filters.from) && (!filters.to || p.createdAt.slice(0,10) <= filters.to));
  const total = rows.reduce((n,p) => n + Number(p.commission || 0), 0);
  return '<div class="section-heading"><h2>العمولات</h2></div><div class="stats">' + stat('إجمالي العمولات المعروضة', money(total), 'wallet') +
    stat('عدد الإعلانات المعروضة', number(rows.length), 'building') + '</div>' +
    '<form id="commission-filters" class="filter-panel"><div class="form-grid">' + field('رقم الإعلان','reference',filters.reference) +
    field('من تاريخ الإضافة','from',filters.from,'date') + field('إلى تاريخ الإضافة','to',filters.to,'date') +
    '</div><div class="actions" style="justify-content:flex-start;margin-top:14px"><button class="button primary">' + icon('search') +
    ' تصفية</button><button type="reset" class="button secondary">مسح الفلاتر</button></div></form>' +
    (rows.length ? '<div class="table-wrap"><table><thead><tr><th>الإعلان</th><th>السعر الحقيقي</th><th>نسبة العمولة</th><th>العمولة</th><th>تكلفة الإعلان</th><th>تاريخ الإضافة</th></tr></thead><tbody>' +
      rows.map(p => '<tr><td>' + e(p.reference) + '</td><td>' + money(p.realPrice) + '</td><td>' + number(p.commissionRate) + '٪</td><td>' +
        money(p.commission) + '</td><td>' + money(p.adCost) + '</td><td>' + dateLabel(p.createdAt) + '</td></tr>').join('') + '</tbody></table></div>' :
      emptyState('لا توجد عمولات معروضة', 'ستظهر العمولات هنا بعد إضافة الإعلانات أو تغيير الفلاتر.', 'wallet'));
}
