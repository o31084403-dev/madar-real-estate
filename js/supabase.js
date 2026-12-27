// Supabase REST & Auth client (no external dependencies).
// Public reads use the publishable/anon key against the `public_listings` view.
// Admin CRUD requires a signed-in Supabase Auth session (enforced by RLS).

const SESSION_KEY = 'madar-supabase-session-v1';

function normalizeBase(url) {
  const base = new URL(url);
  if (!['https:', 'http:'].includes(base.protocol)) throw new Error('رابط المشروع غير صالح');
  return base.href.replace(/\/$/, '');
}

export function isSupabaseConfigured(settings) {
  return Boolean(settings?.supabaseUrl && settings?.publicKey);
}

export function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw);
    if (!session?.access_token) return null;
    return session;
  } catch { return null; }
}

function saveSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  } catch { /* ignore storage errors */ }
}

export async function signInAdmin(settings, email, password) {
  const base = normalizeBase(settings.supabaseUrl);
  const response = await fetch(base + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: {apikey: settings.publicKey, 'Content-Type': 'application/json'},
    body: JSON.stringify({email: String(email).trim(), password})
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error_description || data.msg || 'بيانات الدخول غير صحيحة');
  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600)),
    user: data.user || null
  };
  saveSession(session);
  return session;
}

export async function refreshAdminSession(settings) {
  const current = loadSession();
  if (!current?.refresh_token) return null;
  const base = normalizeBase(settings.supabaseUrl);
  const response = await fetch(base + '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    headers: {apikey: settings.publicKey, 'Content-Type': 'application/json'},
    body: JSON.stringify({refresh_token: current.refresh_token})
  });
  if (!response.ok) { saveSession(null); return null; }
  const data = await response.json();
  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || (Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600)),
    user: data.user || current.user
  };
  saveSession(session);
  return session;
}

export async function getValidSession(settings) {
  const current = loadSession();
  if (!current) return null;
  const now = Math.floor(Date.now() / 1000);
  if (current.expires_at && current.expires_at - now < 60) {
    return await refreshAdminSession(settings);
  }
  return current;
}

export async function signOutAdmin(settings) {
  const current = loadSession();
  saveSession(null);
  if (!current?.access_token || !isSupabaseConfigured(settings)) return;
  try {
    const base = normalizeBase(settings.supabaseUrl);
    await fetch(base + '/auth/v1/logout', {
      method: 'POST',
      headers: {apikey: settings.publicKey, Authorization: 'Bearer ' + current.access_token}
    });
  } catch { /* ignore network errors on logout */ }
}

const mapPublicRow = p => ({
  id: p.id, reference: p.reference, type: p.type, areaName: p.area_name,
  area: p.area, rooms: p.rooms, bathrooms: p.bathrooms, images: p.images || [],
  details: p.details, editedText: p.edited_text, publicPrice: p.public_price,
  publishedAt: p.published_at
});

const mapAdminRow = p => ({
  ...mapPublicRow(p),
  source: p.source || '',
  originalText: p.original_text || '',
  realPrice: p.real_price == null ? null : Number(p.real_price),
  publicPrice: Number(p.public_price) || 0,
  commissionRate: p.commission_rate == null ? null : Number(p.commission_rate),
  commission: p.commission == null ? null : Number(p.commission),
  adCost: p.ad_cost == null ? null : Number(p.ad_cost),
  status: p.status || 'draft',
  createdAt: p.created_at,
  updatedAt: p.updated_at,
  publicationHistory: Array.isArray(p.publication_history) ? p.publication_history : []
});

const toAdminPayload = (p, userId) => ({
  id: p.id,
  owner_id: userId,
  reference: p.reference,
  type: p.type,
  area_name: p.areaName,
  area: Number(p.area) || 0,
  rooms: p.rooms == null ? null : Number(p.rooms),
  bathrooms: p.bathrooms == null ? null : Number(p.bathrooms),
  images: Array.isArray(p.images) ? p.images : [],
  details: p.details || '',
  source: p.source || '',
  original_text: p.originalText || '',
  edited_text: p.editedText || '',
  real_price: p.realPrice == null ? null : Number(p.realPrice),
  public_price: Number(p.publicPrice) || 0,
  commission_rate: p.commissionRate == null ? null : Number(p.commissionRate),
  commission: p.commission == null ? null : Number(p.commission),
  ad_cost: p.adCost == null ? null : Number(p.adCost),
  status: p.status || 'draft',
  created_at: p.createdAt,
  updated_at: p.updatedAt,
  published_at: p.publishedAt || null,
  publication_history: Array.isArray(p.publicationHistory) ? p.publicationHistory : []
});

export async function fetchPublicListings(settings) {
  if (!isSupabaseConfigured(settings)) return null;
  const base = normalizeBase(settings.supabaseUrl);
  const endpoint = new URL(base + '/rest/v1/public_listings');
  endpoint.searchParams.set('select', 'id,reference,type,area_name,area,rooms,bathrooms,images,details,edited_text,public_price,published_at');
  endpoint.searchParams.set('order', 'published_at.desc');
  const headers = {apikey: settings.publicKey};
  if (settings.publicKey.startsWith('eyJ')) headers.Authorization = 'Bearer ' + settings.publicKey;
  const response = await fetch(endpoint, {headers});
  if (!response.ok) throw new Error('تعذر تحميل العقارات من Supabase (' + response.status + ')');
  const rows = await response.json();
  return rows.map(mapPublicRow);
}

async function adminRequest(settings, path, options = {}) {
  const session = await getValidSession(settings);
  if (!session) throw new Error('انتهت الجلسة، سجّل الدخول مرة أخرى');
  const base = normalizeBase(settings.supabaseUrl);
  const headers = {
    apikey: settings.publicKey,
    Authorization: 'Bearer ' + session.access_token,
    ...(options.headers || {})
  };
  const response = await fetch(base + path, {...options, headers});
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || err.error || 'تعذر تنفيذ العملية (' + response.status + ')');
  }
  return {response, session};
}

export async function fetchAdminProperties(settings) {
  const {response} = await adminRequest(settings, '/rest/v1/properties?select=*&order=created_at.desc');
  const rows = await response.json();
  return rows.map(mapAdminRow);
}

export async function createAdminProperty(settings, property) {
  const session = await getValidSession(settings);
  if (!session?.user?.id) throw new Error('انتهت الجلسة، سجّل الدخول مرة أخرى');
  const payload = toAdminPayload(property, session.user.id);
  const {response} = await adminRequest(settings, '/rest/v1/properties', {
    method: 'POST',
    headers: {'Content-Type': 'application/json', Prefer: 'return=representation'},
    body: JSON.stringify(payload)
  });
  const rows = await response.json();
  return rows[0] ? mapAdminRow(rows[0]) : property;
}

export async function updateAdminProperty(settings, property) {
  const session = await getValidSession(settings);
  if (!session?.user?.id) throw new Error('انتهت الجلسة، سجّل الدخول مرة أخرى');
  const payload = toAdminPayload(property, session.user.id);
  delete payload.id;
  delete payload.created_at;
  const {response} = await adminRequest(settings, '/rest/v1/properties?id=eq.' + encodeURIComponent(property.id), {
    method: 'PATCH',
    headers: {'Content-Type': 'application/json', Prefer: 'return=representation'},
    body: JSON.stringify(payload)
  });
  const rows = await response.json();
  return rows[0] ? mapAdminRow(rows[0]) : property;
}

export async function deleteAdminProperty(settings, id) {
  await adminRequest(settings, '/rest/v1/properties?id=eq.' + encodeURIComponent(id), {
    method: 'DELETE'
  });
}

export async function uploadAdminImage(settings, file) {
  const session = await getValidSession(settings);
  if (!session?.user?.id) throw new Error('انتهت الجلسة، سجّل الدخول مرة أخرى');
  const base = normalizeBase(settings.supabaseUrl);
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const objectPath = `${session.user.id}/${crypto.randomUUID()}.${ext}`;
  const response = await fetch(`${base}/storage/v1/object/property-images/${objectPath}`, {
    method: 'POST',
    headers: {
      apikey: settings.publicKey,
      Authorization: 'Bearer ' + session.access_token,
      'Content-Type': file.type || 'image/jpeg'
    },
    body: file
  });
  if (!response.ok) {
    const err = await response.json().catch(() => ({}));
    throw new Error(err.message || 'تعذر رفع الصورة');
  }
  return `${base}/storage/v1/object/public/property-images/${objectPath}`;
}
