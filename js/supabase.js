// Reads the public listing feed when a project URL and publishable key are configured.
export async function fetchPublicListings(settings) {
  if (!settings.supabaseUrl || !settings.publicKey) return null;
  const base = new URL(settings.supabaseUrl);
  if (!['https:', 'http:'].includes(base.protocol)) throw new Error('رابط المشروع غير صالح');
  const endpoint = new URL(base.href.replace(/\/$/, '') + '/rest/v1/public_listings');
  endpoint.searchParams.set('select', 'id,reference,type,area_name,area,rooms,bathrooms,images,details,edited_text,public_price,published_at');
  endpoint.searchParams.set('order', 'published_at.desc');
  const response = await fetch(endpoint, {headers:{apikey:settings.publicKey, Authorization:'Bearer ' + settings.publicKey}});
  if (!response.ok) throw new Error('تعذر تحميل العقارات من Supabase (' + response.status + ')');
  const rows = await response.json();
  return rows.map(p => ({id:p.id, reference:p.reference, type:p.type, areaName:p.area_name, area:p.area, rooms:p.rooms, bathrooms:p.bathrooms, images:p.images || [], details:p.details, editedText:p.edited_text, publicPrice:p.public_price, publishedAt:p.published_at}));
}
