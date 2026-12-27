import {escapeHTML as e, field, icon, toast} from './ui.js';
import {saveSettings} from './data.js';
import {fetchPublicListings} from './supabase.js';
import {whatsappNumber} from './contact.js';
export function settingsView(s) {
  return '<div class="section-heading"><h2>الإعدادات</h2></div><form id="settings-form" class="panel">' +
    '<fieldset class="form-section"><legend>الملف المحلي</legend><div class="form-grid">' + field('الاسم','name',s.name) +
    field('رقم واتساب مع رمز الدولة','whatsapp',s.whatsapp,'tel','placeholder="201..."') + '</div></fieldset>' +
    '<fieldset class="form-section"><legend>قراءة العقارات من Supabase</legend><p class="muted">هذه الإعدادات محفوظة في هذا المتصفح. لا تضع مفاتيح سرية هنا.</p><div class="form-grid">' +
    field('رابط المشروع','supabaseUrl',s.supabaseUrl,'url','placeholder="https://project.supabase.co"') +
    field('المفتاح العام القابل للنشر','publicKey',s.publicKey,'text','autocomplete="off"') + '</div></fieldset>' +
    '<div class="actions" style="justify-content:flex-start;margin-top:18px"><button class="button primary" type="submit">حفظ الإعدادات</button>' +
    '<button class="button secondary" type="button" id="test-feed">' + icon('eye') + ' اختبار قراءة العقارات</button></div></form>' +
    '<p class="notice" style="margin-top:18px">إدارة الحساب وكلمة المرور وتسجيل الدخول السحابي غير مفعّلة في هذه النسخة. مساحة العمل محلية في المتصفح.</p>';
}
export function bindSettings(onSaved) {
  const form = document.querySelector('#settings-form');
  const values = () => Object.fromEntries(new FormData(form));
  form.onsubmit = async event => {
    event.preventDefault();
    const s = values();
    if (s.whatsapp.trim() && !whatsappNumber(s.whatsapp)) return toast('اكتب رقم واتساب صحيحًا مع رمز الدولة', true);
    s.whatsapp = whatsappNumber(s.whatsapp);
    try { await saveSettings(s); toast('تم حفظ الإعدادات'); await onSaved(); }
    catch { toast('تعذر حفظ الإعدادات', true); }
  };
  form.querySelector('#test-feed').onclick = async event => {
    const button = event.currentTarget; button.disabled = true;
    try {
      const rows = await fetchPublicListings(values());
      if (rows === null) toast('أدخل رابط المشروع والمفتاح العام أولًا', true);
      else toast('تمت قراءة ' + rows.length + ' إعلان من المصدر');
    } catch (error) { toast(error.message || 'تعذر الاتصال', true); }
    finally { button.disabled = false; }
  };
}
