import {icon, escapeHTML as e, field, selectField, emptyState, toast, confirmAction, money} from './ui.js';
import {getProperties, putProperty, deleteProperty, getSettings, setStatus, publicProjection, TYPES} from './data.js';
import {editProperty, propertyCard, showProperty} from './properties.js';
import {dashboard, propertyTable} from './dashboard.js';
import {commissionView} from './commissions.js';
import {settingsView, bindSettings} from './settings.js';
import {filterPublic, filterPrivate, privateFilters} from './filters.js';
import {
  fetchPublicListings, isSupabaseConfigured, getValidSession, signInAdmin, signOutAdmin,
  fetchAdminProperties, createAdminProperty, updateAdminProperty, deleteAdminProperty, uploadAdminImage
} from './supabase.js';
import {siteConfig} from './site-config.js';
import {parseBudget} from './budget.js';

const app = document.querySelector('#app');
const localHost = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
let mode = 'public', section = 'dashboard', privateItems = [], publicItems = [], settings = {};
let cloudMode = false;
let publicFilter = {}, adminFilter = {}, commissionFilter = {};
let renderVersion = 0;
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));

function header() {
  const owner = mode === 'workspace' || mode === 'admin-login';
  document.body.classList.toggle('owner-mode', owner);
  document.querySelector('.main-nav').hidden = owner;
  document.querySelector('.brand small').textContent = owner ? 'لوحة الإدارة' : 'منصة العقارات';
  document.title = owner ? 'لوحة الإدارة | مدار العقارية' : 'مدار العقارية | منصة العقارات';
  document.querySelector('#public-nav').classList.toggle('active', mode === 'public');
  document.querySelector('#listings-nav').classList.remove('active');
  const action = document.querySelector('#workspace-action');
  action.hidden = !owner;
  action.innerHTML = icon('building') + '<span>العودة للموقع</span>';
}

function connectionSettings() {
  return {
    supabaseUrl: siteConfig.supabaseUrl || (localHost ? settings.supabaseUrl : ''),
    publicKey: siteConfig.publicKey || (localHost ? settings.publicKey : ''),
    whatsapp: (localHost ? settings.whatsapp : '') || siteConfig.whatsapp
  };
}

function cloudStore() {
  const cfg = connectionSettings();
  return {
    list: () => fetchAdminProperties(cfg),
    create: item => createAdminProperty(cfg, item),
    update: item => updateAdminProperty(cfg, item),
    remove: id => deleteAdminProperty(cfg, id),
    uploadImage: file => uploadAdminImage(cfg, file)
  };
}

function publicShell() {
  app.innerHTML = '<section class="hero"><div class="shell hero-inner"><div class="hero-copy">' +
    '<span class="eyebrow">' + icon('spark') + ' منصتك العقارية</span>' +
    '<h1>عقارك القادم <em>يبدأ من هنا</em></h1>' +
    '<p>استكشف العقارات المتاحة، وقارن التفاصيل والأسعار، وتواصل مباشرة للاستفسار عن العقار المناسب لك.</p></div>' +
    '<div class="hero-art" aria-hidden="true"><img src="assets/architecture.svg" alt=""></div></div></section>' +
    '<div class="shell search-wrap"><form id="public-search" class="search-panel">' +
    '<label class="field region-search"><span>المنطقة</span><div class="input-icon">' + icon('pin') +
    '<input name="areaName" placeholder="اكتب اسم المنطقة" value="' + e(publicFilter.areaName) + '"></div></label>' +
    selectField('نوع العقار','type',TYPES,publicFilter.type,'كل الأنواع') +
    field('الميزانية حتى (ج.م)','budgetText',publicFilter.budgetText,'text','dir="auto" aria-describedby="budget-help" placeholder="مثال: ثلاثة مليون"') +
    '<button class="button primary" type="submit">' + icon('search') + ' بحث</button>' +
    '<small class="budget-help" id="budget-help" aria-live="polite">يمكنك كتابة الميزانية بالحروف أو الأرقام.</small></form></div>' +
    '<section class="shell content" id="listings"><div class="section-heading"><div><div class="heading-line">' +
    '<h2>العقارات المتاحة</h2><span class="count" id="result-count">—</span></div>' +
    '<p>نتائج البحث حسب المنطقة ونوع العقار والميزانية.</p></div>' +
    '<button class="button secondary" id="reset-public"' + (Object.values(publicFilter).some(Boolean) ? '' : ' hidden') + '>مسح البحث</button></div>' +
    '<div id="public-results" aria-live="polite"></div></section>';
  const search = app.querySelector('#public-search');
  const budget = search.elements.budgetText;
  const help = search.querySelector('#budget-help');
  function updateBudgetHelp() {
    budget.setCustomValidity('');
    const amount = parseBudget(budget.value);
    help.textContent = amount === null ? 'يمكنك كتابة الميزانية بالحروف أو الأرقام.' : 'الميزانية المحددة ' + money(amount);
  }
  budget.oninput = updateBudgetHelp;
  updateBudgetHelp();
  search.onsubmit = event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(search));
    const amount = parseBudget(values.budgetText);
    if (values.budgetText.trim() && amount === null) {
      budget.setCustomValidity('اكتب ميزانية مثل ثلاثة مليون أو مليون ونص.');
      budget.reportValidity();
      return;
    }
    publicFilter = {...values, maxPrice:amount ?? ''}; renderPublicResults();
    document.querySelector('#listings').scrollIntoView({behavior:'smooth', block:'start'});
  };
  app.querySelector('#reset-public')?.addEventListener('click', () => { publicFilter = {}; publicShell(); renderPublicResults(); });
}

function renderPublicResults() {
  const result = app.querySelector('#public-results');
  if (!result) return;
  const filtered = filterPublic(publicItems, publicFilter);
  app.querySelector('#reset-public').hidden = !Object.values(publicFilter).some(Boolean);
  app.querySelector('#result-count').textContent = filtered.length.toLocaleString('ar-EG') + ' عقار';
  result.innerHTML = filtered.length ? '<div class="cards">' + filtered.map(propertyCard).join('') + '</div>' :
    emptyState(publicItems.length ? 'لا توجد نتائج مطابقة' : 'لا توجد عقارات منشورة حاليًا',
      publicItems.length ? 'جرّب تغيير كلمات البحث أو تعديل الفلاتر.' : 'ستظهر العقارات هنا عند نشر أول إعلان متاح.', 'building',
      publicItems.length ? '<button class="button secondary" data-clear-public>مسح البحث</button>' : '');
}

async function showPublic() {
  mode = 'public'; const version = ++renderVersion; header(); publicShell();
  app.querySelector('#public-results').innerHTML = '<div class="notice">جارٍ تحميل العقارات…</div>';
  try {
    settings = localHost ? await getSettings() : {};
    const remote = await fetchPublicListings(connectionSettings());
    const items = remote ?? (localHost ? (await getProperties()).filter(p => p.status === 'published').map(publicProjection) : []);
    if (version !== renderVersion) return;
    publicItems = items; renderPublicResults();
  } catch (error) {
    if (version !== renderVersion) return;
    publicItems = []; app.querySelector('#public-results').innerHTML = '<div class="notice">' + e(error.message || 'تعذر تحميل العقارات') +
      ' <button class="button secondary small" data-retry>إعادة المحاولة</button></div>';
  }
}

function showAdminLogin(message = '') {
  mode = 'admin-login'; header();
  app.innerHTML = '<div class="shell content" style="max-width:460px">' +
    '<div class="panel"><h1>دخول الإدارة</h1>' +
    '<p class="muted" style="margin-bottom:16px">سجّل الدخول بحساب المدير لإضافة أو تعديل أو حذف الإعلانات.</p>' +
    (message ? '<div class="notice" style="margin-bottom:14px">' + e(message) + '</div>' : '') +
    '<form id="admin-login-form" class="form-grid" style="grid-template-columns:1fr">' +
    field('البريد الإلكتروني', 'email', '', 'email', 'required autocomplete="username" dir="ltr"') +
    field('كلمة المرور', 'password', '', 'password', 'required autocomplete="current-password" dir="ltr"') +
    '<button class="button primary" type="submit" id="login-submit">تسجيل الدخول</button>' +
    '</form></div></div>';
  const form = app.querySelector('#admin-login-form');
  form.onsubmit = async event => {
    event.preventDefault();
    const btn = form.querySelector('#login-submit');
    btn.disabled = true;
    try {
      await signInAdmin(connectionSettings(), form.elements.email.value, form.elements.password.value);
      toast('تم تسجيل الدخول بنجاح');
      await showWorkspace('dashboard');
    } catch (error) {
      toast(error.message || 'تعذر تسجيل الدخول', true);
    } finally { btn.disabled = false; }
  };
}

function showSetupRequired() {
  mode = 'admin-login'; header();
  app.innerHTML = '<div class="shell content" style="max-width:680px">' +
    '<div class="panel"><h1>إعداد قاعدة البيانات السحابية مطلوب</h1>' +
    '<p class="muted" style="margin-bottom:14px">لتشغيل لوحة الإدارة أونلاين من نفس الرابط بحيث يرى الزبائن كل إعلان تضيفه فورًا وتكون الإضافة والحذف لك وحدك:</p>' +
    '<ol style="padding-right:20px;line-height:1.9;margin-bottom:16px">' +
    '<li>أنشئ مشروعًا مجانيًا على Supabase.</li>' +
    '<li>شغّل ملف <code>supabase-setup.sql</code> الموجود في المستودع داخل SQL Editor.</li>' +
    '<li>أنشئ حساب المدير من Authentication → Users (بإيميلك وكلمة مرور قوية).</li>' +
    '<li>ضع <code>supabaseUrl</code> و<code>publicKey</code> داخل ملف <code>js/site-config.js</code>.</li>' +
    '</ol>' +
    '<button class="button secondary" type="button" id="back-to-site">العودة لصفحة العملاء</button></div></div>';
  app.querySelector('#back-to-site').onclick = goHome;
}

const sections = [['dashboard','لوحة التحكم','chart'],['properties','إعلاناتي','building'],['search','البحث المتقدم','sliders'],
  ['commissions','العمولات','wallet'],['settings','الإعدادات','settings']];

function workspaceShell() {
  app.innerHTML = '<div class="shell workspace"><div class="page-heading owner-heading"><div><h1>لوحة إدارة العقارات</h1>' +
    '<p>أضف إعلاناتك وعدّلها وانشرها، وتابع العمولات (الافتراضي 0.3٪ = 3,000 ج.م لكل مليون).</p></div>' +
    '<div class="actions"><button class="button primary" type="button" data-add>' + icon('plus') + ' إضافة إعلان جديد</button>' +
    (cloudMode ? '<button class="button secondary" type="button" data-logout>تسجيل الخروج</button>' : '') + '</div></div>' +
    (cloudMode
      ? '<div class="notice">متصل بقاعدة البيانات السحابية (Supabase). أي إعلان تنشره يظهر فورًا للعملاء على نفس الرابط.</div>'
      : '<div class="notice">مساحة تطوير محلية. تُحفظ البيانات في هذا المتصفح فقط.</div>') +
    '<div class="workspace-layout"><nav class="side-nav" aria-label="أقسام مساحة العمل">' +
    sections.map(([id,label,symbol]) => '<button type="button" data-section="' + id + '" class="' + (section === id ? 'active' : '') + '">' +
      icon(symbol) + e(label) + '</button>').join('') + '</nav>' +
    '<div class="workspace-main" id="workspace-main"></div></div></div>';
}

function renderWorkspaceMain() {
  const main = app.querySelector('#workspace-main');
  if (!main) return;
  const sorted = [...privateItems].sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  if (section === 'dashboard') main.innerHTML = dashboard(sorted);
  if (section === 'properties') main.innerHTML = '<div class="section-heading"><h2>إعلاناتي</h2><button class="button primary" data-add>' + icon('plus') + ' إضافة إعلان</button></div>' + propertyTable(sorted);
  if (section === 'search') {
    main.innerHTML = '<div class="section-heading"><h2>البحث المتقدم</h2></div>' + privateFilters(adminFilter) +
      '<div id="private-results">' + propertyTable(filterPrivate(sorted, adminFilter)) + '</div>';
    const form = main.querySelector('#private-filters');
    form.onsubmit = event => { event.preventDefault(); adminFilter = Object.fromEntries(new FormData(form)); renderWorkspaceMain(); };
    form.onreset = event => { event.preventDefault(); adminFilter = {}; renderWorkspaceMain(); };
  }
  if (section === 'commissions') {
    main.innerHTML = commissionView(sorted, commissionFilter);
    const form = main.querySelector('#commission-filters');
    form.onsubmit = event => { event.preventDefault(); commissionFilter = Object.fromEntries(new FormData(form)); renderWorkspaceMain(); };
    form.onreset = event => { event.preventDefault(); commissionFilter = {}; renderWorkspaceMain(); };
  }
  if (section === 'settings') {
    main.innerHTML = settingsView({...settings, whatsapp: settings.whatsapp || siteConfig.whatsapp});
    bindSettings(refreshWorkspace);
  }
}

async function showWorkspace(next = section) {
  settings = localHost ? await getSettings() : {};
  const cfg = connectionSettings();
  cloudMode = isSupabaseConfigured(cfg);

  if (cloudMode) {
    const session = await getValidSession(cfg);
    if (!session) return showAdminLogin();
  } else if (!localHost) {
    return showSetupRequired();
  }

  mode = 'workspace'; section = next; const version = ++renderVersion; header();
  app.innerHTML = '<div class="shell content"><div class="notice">جارٍ تحميل مساحة العمل…</div></div>';
  try {
    if (cloudMode) {
      privateItems = await fetchAdminProperties(cfg);
    } else {
      [privateItems, settings] = await Promise.all([getProperties(), getSettings()]);
    }
    if (version !== renderVersion) return;
    workspaceShell(); renderWorkspaceMain();
  } catch (error) {
    if (version === renderVersion) {
      if (cloudMode) return showAdminLogin(error.message || 'تعذر تحميل البيانات، سجّل الدخول مرة أخرى');
      app.innerHTML = '<div class="shell content"><div class="notice">' + e(error.message || 'تعذر فتح مساحة العمل') + '</div></div>';
    }
  }
}

async function refreshWorkspace() {
  if (mode !== 'workspace') return;
  if (cloudMode) {
    privateItems = await fetchAdminProperties(connectionSettings());
  } else {
    [privateItems, settings] = await Promise.all([getProperties(), getSettings()]);
  }
  renderWorkspaceMain();
}

function goHome() {
  const url = new URL(location.href);
  if (url.searchParams.has('workspace') || url.searchParams.has('admin')) {
    url.searchParams.delete('workspace');
    url.searchParams.delete('admin');
    history.replaceState(null, '', url.pathname + (url.search ? url.search : ''));
  }
  showPublic(); window.scrollTo({top:0, behavior:'smooth'});
}

document.querySelector('#home-link').onclick = event => { event.preventDefault(); goHome(); };
document.querySelector('#public-nav').onclick = goHome;
document.querySelector('#listings-nav').onclick = async () => {
  if (mode !== 'public') await showPublic();
  document.querySelector('#listings')?.scrollIntoView({behavior:'smooth'});
};
document.querySelector('#workspace-action').onclick = goHome;

app.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  try {
    if ('retry' in d) return await showPublic();
    if ('clearPublic' in d) { publicFilter = {}; publicShell(); return renderPublicResults(); }
    if ('detail' in d) {
      const p = publicItems.find(x => String(x.id) === d.detail);
      if (p) showProperty(p, {whatsapp: connectionSettings().whatsapp});
      return;
    }
    if (mode !== 'workspace') return;
    if ('logout' in d) {
      await signOutAdmin(connectionSettings());
      toast('تم تسجيل الخروج');
      return goHome();
    }
    if ('section' in d) { section = d.section; workspaceShell(); return renderWorkspaceMain(); }
    const store = cloudMode ? cloudStore() : null;
    if ('add' in d) return await editProperty(null, refreshWorkspace, store);
    const id = d.view || d.edit || d.status || d.delete;
    const p = privateItems.find(x => x.id === id);
    if (!p) return;
    if (d.view) return showProperty(p, {privateView: true});
    if (d.edit) return await editProperty(p, refreshWorkspace, store);
    if (d.delete && await confirmAction('حذف الإعلان', 'هل تريد حذف الإعلان ' + p.reference + ' نهائيًا؟', 'حذف الإعلان')) {
      if (store) await store.remove(p.id);
      else await deleteProperty(p.id);
      toast('تم حذف الإعلان');
      return await refreshWorkspace();
    }
    if (d.status) {
      const next = p.status === 'published' ? 'draft' : 'published';
      if (next === 'published' && (!String(p.editedText || '').trim() || !Number(p.publicPrice))) {
        return toast('أضف النص المعدل والسعر المعروض قبل النشر', true);
      }
      const updated = setStatus(p, next);
      if (store) await store.update(updated);
      else await putProperty(updated);
      toast(next === 'published' ? 'تم النشر' : 'تم إلغاء النشر');
      return await refreshWorkspace();
    }
  } catch (error) { toast(error.message || 'تعذر إتمام العملية', true); }
});

const params = new URL(location.href).searchParams;
if (params.has('admin') || (localHost && params.get('workspace') === 'local')) showWorkspace();
else showPublic();
