import {icon, escapeHTML as e, field, selectField, emptyState, toast, confirmAction, money} from './ui.js';
import {getProperties, putProperty, deleteProperty, getSettings, setStatus, publicProjection, TYPES} from './data.js';
import {editProperty, propertyCard, showProperty} from './properties.js';
import {dashboard, propertyTable} from './dashboard.js';
import {commissionView} from './commissions.js';
import {settingsView, bindSettings} from './settings.js';
import {filterPublic, filterPrivate, privateFilters} from './filters.js';
import {fetchPublicListings} from './supabase.js';
import {siteConfig} from './site-config.js';
import {parseBudget} from './budget.js';

const app = document.querySelector('#app');
const localHost = ['localhost','127.0.0.1','[::1]'].includes(location.hostname);
let mode = 'public', section = 'dashboard', privateItems = [], publicItems = [], settings = {};
let publicFilter = {}, adminFilter = {}, commissionFilter = {};
let renderVersion = 0;
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));

function header() {
  const owner = mode === 'workspace';
  document.body.classList.toggle('owner-mode', owner);
  document.querySelector('.main-nav').hidden = owner;
  document.querySelector('.brand small').textContent = owner ? 'لوحة الإدارة' : 'منصة العقارات';
  document.title = owner ? 'لوحة الإدارة | مدار العقارية' : 'مدار العقارية | منصة العقارات';
  document.querySelector('#public-nav').classList.toggle('active', mode === 'public');
  document.querySelector('#listings-nav').classList.remove('active');
  const action = document.querySelector('#workspace-action');
  action.hidden = mode !== 'workspace';
  action.innerHTML = icon('building') + '<span>العودة للموقع</span>';
}
function connectionSettings() {
  return {supabaseUrl:siteConfig.supabaseUrl || (localHost ? settings.supabaseUrl : ''),
    publicKey:siteConfig.publicKey || (localHost ? settings.publicKey : ''),
    whatsapp:(localHost ? settings.whatsapp : '') || siteConfig.whatsapp};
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
const sections = [['dashboard','لوحة التحكم','chart'],['properties','إعلاناتي','building'],['search','البحث المتقدم','sliders'],
  ['commissions','العمولات','wallet'],['settings','الإعدادات','settings']];
function workspaceShell() {
  app.innerHTML = '<div class="shell workspace"><div class="page-heading owner-heading"><div><h1>لوحة إدارة العقارات</h1>' +
    '<p>أضف إعلاناتك وعدّلها وانشرها، وتابع العمولات من هنا.</p></div>' +
    '<button class="button primary" type="button" data-add>' + icon('plus') + ' إضافة إعلان جديد</button></div>' +
    '<div class="notice">مساحة تطوير محلية. تُحفظ البيانات في هذا المتصفح فقط، ولا تُزامن مع Supabase. تجنب إدخال بيانات خاصة على جهاز مشترك.</div>' +
    '<div class="workspace-layout"><nav class="side-nav" aria-label="أقسام مساحة العمل">' +
    sections.map(([id,label,symbol]) => '<button type="button" data-section="' + id + '" class="' + (section === id ? 'active' : '') + '">' +
      icon(symbol) + e(label) + '</button>').join('') + '</nav>' +
    '<div class="workspace-main" id="workspace-main"></div></div></div>';
}
function renderWorkspaceMain() {
  const main = app.querySelector('#workspace-main');
  if (!main) return;
  const sorted = [...privateItems].sort((a,b) => b.createdAt.localeCompare(a.createdAt));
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
    main.innerHTML = settingsView({...settings, whatsapp:settings.whatsapp || siteConfig.whatsapp});
    bindSettings(refreshWorkspace);
  }
}
async function showWorkspace(next = section) {
  if (!localHost) return;
  mode = 'workspace'; section = next; const version = ++renderVersion; header();
  app.innerHTML = '<div class="shell content"><div class="notice">جارٍ تحميل مساحة العمل…</div></div>';
  try {
    [privateItems, settings] = await Promise.all([getProperties(), getSettings()]);
    if (version !== renderVersion) return;
    workspaceShell(); renderWorkspaceMain();
  } catch (error) { if (version === renderVersion) app.innerHTML = '<div class="shell content"><div class="notice">' + e(error.message || 'تعذر فتح مساحة العمل') + '</div></div>'; }
}
async function refreshWorkspace() {
  if (mode !== 'workspace') return;
  [privateItems, settings] = await Promise.all([getProperties(), getSettings()]);
  renderWorkspaceMain();
}
function goHome() {
  if (new URL(location.href).searchParams.has('workspace')) history.replaceState(null, '', location.pathname);
  showPublic(); window.scrollTo({top:0, behavior:'smooth'});
}
document.querySelector('#home-link').onclick = event => { event.preventDefault(); goHome(); };
document.querySelector('#public-nav').onclick = goHome;
document.querySelector('#listings-nav').onclick = async () => {
  if (mode !== 'public') await showPublic();
  document.querySelector('#listings')?.scrollIntoView({behavior:'smooth'});
};
document.querySelector('#workspace-action').onclick = () => {
  goHome();
};
app.addEventListener('click', async event => {
  const button = event.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  try {
    if ('retry' in d) return await showPublic();
    if ('clearPublic' in d) { publicFilter = {}; publicShell(); return renderPublicResults(); }
    if ('detail' in d) {
      const p = publicItems.find(x => String(x.id) === d.detail);
      if (p) showProperty(p, {whatsapp:connectionSettings().whatsapp});
      return;
    }
    if (mode !== 'workspace') return;
    if ('section' in d) { section = d.section; workspaceShell(); return renderWorkspaceMain(); }
    if ('add' in d) return await editProperty(null, refreshWorkspace);
    const id = d.view || d.edit || d.status || d.delete;
    const p = privateItems.find(x => x.id === id);
    if (!p) return;
    if (d.view) return showProperty(p, {privateView:true});
    if (d.edit) return await editProperty(p, refreshWorkspace);
    if (d.delete && await confirmAction('حذف الإعلان', 'هل تريد حذف الإعلان ' + p.reference + ' نهائيًا؟', 'حذف الإعلان')) {
      await deleteProperty(p.id); toast('تم حذف الإعلان'); return await refreshWorkspace();
    }
    if (d.status) {
      const next = p.status === 'published' ? 'draft' : 'published';
      if (next === 'published' && (!p.editedText.trim() || !Number(p.publicPrice))) return toast('أضف النص المعدل والسعر المعروض قبل النشر', true);
      await putProperty(setStatus(p, next)); toast(next === 'published' ? 'تم النشر' : 'تم إلغاء النشر'); return await refreshWorkspace();
    }
  } catch (error) { toast(error.message || 'تعذر إتمام العملية', true); }
});
if (localHost && new URL(location.href).searchParams.get('workspace') === 'local') showWorkspace();
else showPublic();
