import {field, selectField, icon} from './ui.js';
import {TYPES} from './data.js';
const text = value => String(value ?? '').trim().toLocaleLowerCase('ar');
const contains = (value, query) => !text(query) || text(value).includes(text(query));
function range(value, min, max) {
  return (min === '' || min == null || Number(value) >= Number(min)) &&
    (max === '' || max == null || Number(value) <= Number(max));
}
export function filterPublic(items, f = {}) {
  return items.filter(p => contains(p.areaName, f.areaName) &&
    (!f.type || p.type === f.type) && range(p.publicPrice, '', f.maxPrice));
}
export function filterPrivate(items, f = {}) {
  return items.filter(p => contains(p.reference, f.reference) && (!f.type || p.type === f.type) &&
    contains(p.areaName, f.areaName) && range(p.realPrice, f.minPrice, f.maxPrice) &&
    (!f.status || p.status === f.status) && contains(p.source, f.source) &&
    (!f.createdDate || String(p.createdAt).slice(0,10) === f.createdDate));
}
export function privateFilters(f = {}) {
  const status = '<label class="field"><span>حالة النشر</span><select name="status"><option value="">الكل</option><option value="published"' + (f.status === 'published' ? ' selected' : '') + '>تم النشر</option><option value="draft"' + (f.status === 'draft' ? ' selected' : '') + '>لم يتم النشر</option></select></label>';
  return '<form id="private-filters" class="filter-panel"><div class="form-grid">' +
    field('رقم الإعلان', 'reference', f.reference) + selectField('نوع العقار','type',TYPES,f.type) +
    field('المنطقة','areaName',f.areaName) + field('السعر من','minPrice',f.minPrice,'number','min="0"') +
    field('السعر إلى','maxPrice',f.maxPrice,'number','min="0"') + status +
    field('تاريخ الإضافة','createdDate',f.createdDate,'date') + field('مصدر الإعلان','source',f.source) +
    '</div><div class="actions" style="justify-content:flex-start;margin-top:16px"><button class="button primary" type="submit">' + icon('search') + ' تطبيق البحث</button><button class="button secondary" type="reset">مسح الفلاتر</button></div></form>';
}
