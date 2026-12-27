import {icon, escapeHTML as e, money, number, dateLabel, imageURL, modal, field, toast} from './ui.js';
import {TYPES, DEFAULT_COMMISSION_RATE, newProperty, setStatus, getProperties, getNextReference, insertProperty, putProperty, nextReference, publicProjection, calculateCommission} from './data.js';
import {whatsappLink, copyTextToClipboard} from './contact.js';

function requiredSelect(label, name, values, value) {
  return '<label class="field"><span>' + e(label) + '</span><select name="' + name + '" required><option value="">اختر</option>' +
    values.map(v => '<option value="' + e(v) + '"' + (v === value ? ' selected' : '') + '>' + e(v) + '</option>').join('') + '</select></label>';
}
function textarea(label, name, value, extra = '') {
  return '<label class="field wide"><span>' + e(label) + '</span><textarea name="' + name + '" rows="4" ' + extra + '>' + e(value) + '</textarea></label>';
}
function numeric(label, name, value, min = 0, step = 'any', required = true) {
  return field(label, name, value ?? '', 'number', 'min="' + min + '" step="' + step + '" ' + (required ? 'required' : ''));
}
const optionalNumber = value => value === '' || value == null ? null : Number(value);
function section(title, content) {
  return '<fieldset class="form-section"><legend>' + e(title) + '</legend><div class="form-grid">' + content + '</div></fieldset>';
}
function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) return reject(new Error('اختر صورة بصيغة JPG أو PNG أو WebP أو GIF'));
    if (file.size > 8 * 1024 * 1024) return reject(new Error('حجم الصورة يتجاوز ٨ ميجابايت'));
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    reader.readAsDataURL(file);
  });
}
export async function editProperty(existing, onSaved, store = null) {
  const all = store ? await store.list() : await getProperties();
  const p = existing || newProperty(all);
  if (!existing) p.reference = store ? nextReference(all) : await getNextReference();
  if (p.commissionRate == null) p.commissionRate = DEFAULT_COMMISSION_RATE;
  let images = [...(p.images || [])];
  const body = '<form id="property-form">' +
    section('البيانات الأساسية', field('رقم الإعلان', 'reference', p.reference, 'text', 'readonly') +
      requiredSelect('نوع العقار', 'type', TYPES, p.type) +
      field('المنطقة', 'areaName', p.areaName, 'text', 'required') + numeric('المساحة بالمتر', 'area', p.area, 0) +
      numeric('عدد الغرف', 'rooms', p.rooms, 0, '1', false) + numeric('عدد الحمامات', 'bathrooms', p.bathrooms, 0, '1', false) +
      field('مصدر الإعلان', 'source', p.source) +
      '<div class="field wide"><span>صور العقار</span><label class="file-picker" for="image-input">' + icon('image') + ' اختيار الصور</label><input class="visually-hidden" type="file" id="image-input" accept="image/jpeg,image/png,image/webp,image/gif" multiple><small class="muted">يمكنك إضافة عدة صور، حتى ٨ ميجابايت للصورة.</small><div class="image-previews" id="previews"></div></div>' +
      textarea('تفاصيل العقار العامة', 'details', p.details)) +
    section('نص الإعلان', textarea('الإعلان الأصلي من المكتب', 'originalText', p.originalText, existing ? 'readonly' : '') +
      textarea('الإعلان بعد التعديل · يظهر للعملاء عند النشر', 'editedText', p.editedText)) +
    section('البيانات المالية', numeric('سعر العقار الحقيقي', 'realPrice', p.realPrice, 0, 'any', false) +
      numeric('السعر المعروض للعملاء', 'publicPrice', p.publicPrice) + numeric('نسبة العمولة ٪ (الافتراضي 0.3 = 3,000 للمليون)', 'commissionRate', p.commissionRate, 0, 'any', false) +
      numeric('قيمة العمولة', 'commission', p.commission, 0, 'any', false) + numeric('تكلفة الإعلان', 'adCost', p.adCost, 0, 'any', false)) +
    section('حالة النشر', '<label class="field"><span>الحالة</span><select name="status"><option value="draft"' + (p.status === 'draft' ? ' selected' : '') + '>لم يتم النشر</option><option value="published"' + (p.status === 'published' ? ' selected' : '') + '>تم النشر</option></select></label>') +
    '</form>';
  const el = modal(existing ? 'تعديل الإعلان ' + p.reference : 'إضافة إعلان جديد', body,
    '<button class="button primary" type="submit" form="property-form" id="save-property">حفظ الإعلان</button><button class="button secondary" type="button" data-cancel>إلغاء</button>');
  const form = el.querySelector('form');
  const previews = el.querySelector('#previews');
  const renderImages = () => {
    previews.innerHTML = images.map((src, i) => '<div><img alt="صورة العقار" src="' + e(imageURL(src)) + '"><button type="button" class="button small danger" data-remove-image="' + i + '">حذف</button></div>').join('');
  };
  renderImages();
  previews.onclick = event => {
    const button = event.target.closest('[data-remove-image]');
    if (button) { images.splice(Number(button.dataset.removeImage), 1); renderImages(); }
  };
  let loadingImages = false;
  el.querySelector('#image-input').onchange = async event => {
    loadingImages = true; el.querySelector('#save-property').disabled = true;
    try {
      const files = [...event.target.files];
      const uploader = store?.uploadImage ? async file => {
        if (!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)) throw new Error('اختر صورة بصيغة JPG أو PNG أو WebP أو GIF');
        if (file.size > 8 * 1024 * 1024) throw new Error('حجم الصورة يتجاوز ٨ ميجابايت');
        return await store.uploadImage(file);
      } : readImage;
      const added = await Promise.all(files.map(uploader));
      images.push(...added); renderImages();
    } catch (error) { toast(error.message, true); }
    finally { loadingImages = false; el.querySelector('#save-property').disabled = false; event.target.value = ''; }
  };
  const calc = () => {
    const price = form.elements.realPrice.value, rate = form.elements.commissionRate.value;
    form.elements.commission.value = price === '' || rate === '' ? '' : String(calculateCommission(price, rate));
  };
  form.elements.realPrice.oninput = calc;
  form.elements.commissionRate.oninput = calc;
  el.querySelector('[data-cancel]').onclick = () => el.close();
  form.onsubmit = async event => {
    event.preventDefault();
    if (loadingImages) return;
    const values = Object.fromEntries(new FormData(form));
    if (values.status === 'published' && (!String(values.editedText).trim() || !Number(values.publicPrice))) return toast('أضف النص المعدل والسعر المعروض قبل النشر', true);
    const updated = {...p, ...values, reference:p.reference, originalText:existing ? existing.originalText : values.originalText, images,
      area:Number(values.area), rooms:optionalNumber(values.rooms), bathrooms:optionalNumber(values.bathrooms), realPrice:optionalNumber(values.realPrice),
      publicPrice:Number(values.publicPrice), commissionRate:optionalNumber(values.commissionRate), commission:optionalNumber(values.commission), adCost:optionalNumber(values.adCost),
      status:p.status, updatedAt:new Date().toISOString()};
    const result = setStatus(updated, values.status);
    try {
      el.querySelector('#save-property').disabled = true;
      if (store) {
        if (existing) await store.update(result); else await store.create(result);
      } else {
        if (existing) await putProperty(result); else await insertProperty(result);
      }
      el.close(); toast('تم حفظ الإعلان'); await onSaved();
    }
    catch (error) { toast(error.message || 'تعذر حفظ الإعلان', true); }
    finally { el.querySelector('#save-property').disabled = false; }
  };
}
export function propertyMeta(p) {
  return '<div class="property-meta"><span>' + icon('area') + ' ' + number(p.area) + ' م²</span>' +
    (p.rooms == null ? '' : '<span>' + icon('bed') + ' ' + number(p.rooms) + ' غرف</span>') +
    (p.bathrooms == null ? '' : '<span>' + icon('bath') + ' ' + number(p.bathrooms) + ' حمام</span>') + '</div>';
}
export function propertyCard(p) {
  const img = imageURL(p.images?.[0]);
  return '<article class="property-card"><div class="property-image">' + (img ? '<img src="' + e(img) + '" alt="' + e(p.type) + '" loading="lazy">' : icon('building')) +
    '</div><div class="property-body"><span class="tag">' + e(p.type) + '</span><h3>' + e(p.type) + '</h3>' +
    '<p class="location">' + icon('pin') + ' ' + e(p.areaName) + '</p>' + propertyMeta(p) +
    '<div class="card-bottom"><span class="price">' + money(p.publicPrice) + '</span><button class="button secondary small" data-detail="' + e(p.id) + '">التفاصيل</button></div></div></article>';
}
function detailItem(label, value) {
  return '<div class="detail-item"><small>' + e(label) + '</small><strong>' + e(value) + '</strong></div>';
}
export function showProperty(property, {privateView = false, whatsapp = ''} = {}) {
  const p = privateView ? property : publicProjection(property);
  const photos = (p.images || []).map(imageURL).filter(Boolean);
  const gallery = photos.length ? '<img class="gallery-main" id="gallery-main" src="' + e(photos[0]) + '" alt="صورة العقار"><div class="gallery">' +
    photos.map((src, i) => '<button type="button" class="icon-button' + (i === 0 ? ' selected' : '') + '" style="width:78px;height:62px" data-photo="' + i + '" aria-label="صورة ' + (i+1) + '"><img src="' + e(src) + '" alt=""></button>').join('') + '</div>' : '';
  const details = '<div class="detail-grid">' + detailItem('رقم الإعلان', p.reference) + detailItem('نوع العقار', p.type) +
    detailItem('المنطقة', p.areaName) + detailItem('المساحة', number(p.area) + ' م²') +
    detailItem('الغرف / الحمامات', number(p.rooms) + ' / ' + number(p.bathrooms)) + detailItem('السعر المعروض', money(p.publicPrice)) +
    detailItem('تاريخ النشر', dateLabel(p.publishedAt)) + '</div>';
  const privateDetails = privateView ? '<h3 class="subheading">الإعلان الأصلي</h3><div class="detail-text">' + e(p.originalText || '—') + '</div>' +
    '<h3 class="subheading">البيانات المالية والإدارية</h3><div class="detail-grid">' +
    detailItem('السعر الحقيقي', money(p.realPrice)) + detailItem('نسبة العمولة', number(p.commissionRate) + '٪') +
    detailItem('العمولة', money(p.commission)) + detailItem('تكلفة الإعلان', money(p.adCost)) +
    detailItem('المصدر', p.source || '—') + detailItem('الحالة', p.status === 'published' ? 'تم النشر' : 'لم يتم النشر') +
    detailItem('تاريخ الإضافة', dateLabel(p.createdAt)) + detailItem('آخر تعديل', dateLabel(p.updatedAt)) +
    '</div><h3 class="subheading">سجل النشر</h3><p class="detail-text">' + e((p.publicationHistory || []).map(dateLabel).join('، ') || 'لا توجد عمليات نشر') + '</p>' : '';
  const body = gallery + details + '<h3 class="subheading">تفاصيل العقار</h3><div class="detail-text">' + e(p.details || '—') + '</div>' +
    '<h3 class="subheading">الإعلان المعدل</h3><div class="detail-text">' + e(p.editedText || '—') + '</div>' + privateDetails;
  const el = modal('تفاصيل الإعلان ' + p.reference, body,
    '<button class="button secondary" data-copy>' + icon('copy') + ' نسخ البيانات</button>' +
    (!privateView ? '<button class="button primary" data-whatsapp>' + icon('chat') + ' نسخ والتواصل عبر واتساب</button>' : ''));
  el.querySelectorAll('[data-photo]').forEach(button => button.onclick = () => {
    el.querySelector('#gallery-main').src = photos[Number(button.dataset.photo)];
    el.querySelectorAll('[data-photo]').forEach(b => b.classList.toggle('selected', b === button));
  });
  const copyText = [p.reference, p.type + ' في ' + p.areaName,
    'المساحة ' + number(p.area) + ' م²', 'الغرف ' + number(p.rooms), 'السعر ' + money(p.publicPrice), p.details, p.editedText].filter(Boolean).join('\n');
  el.querySelector('[data-copy]').onclick = async () => {
    const copied = await copyTextToClipboard(copyText);
    toast(copied ? 'تم نسخ بيانات العقار' : 'تعذر النسخ في هذا المتصفح', !copied);
  };
  const contact = el.querySelector('[data-whatsapp]');
  if (contact) contact.onclick = async () => {
    const link = whatsappLink(whatsapp, copyText);
    if (!link) return toast('أضف رقم واتساب من إعدادات الإدارة أولًا', true);
    const copying = copyTextToClipboard(copyText);
    window.open(link, '_blank', 'noopener,noreferrer');
    const copied = await copying;
    if (!copied) toast('فُتح واتساب، وتعذر النسخ في هذا المتصفح', true);
  };
}
