const DB_NAME = 'madar-workspace-v1';
let connection;
function openDB() {
  if (!connection) connection = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('properties', {keyPath:'id'});
      db.createObjectStore('settings', {keyPath:'id'});
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return connection;
}
async function operation(store, mode, action) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(store, mode);
    let result;
    const request = action(tx.objectStore(store));
    request.onsuccess = () => { result = request.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || request.error);
    tx.onabort = () => reject(tx.error || new Error('تعذر إتمام العملية'));
  });
}
export const getProperties = () => operation('properties', 'readonly', s => s.getAll());
export const putProperty = p => operation('properties', 'readwrite', s => s.put(p));
export const deleteProperty = id => operation('properties', 'readwrite', s => s.delete(id));
export async function getSettings() {
  return (await operation('settings', 'readonly', s => s.get('profile'))) || {id:'profile', name:'', whatsapp:'', supabaseUrl:'', publicKey:''};
}
export const saveSettings = settings => operation('settings', 'readwrite', s => s.put({...settings, id:'profile'}));
export function calculateCommission(price, rate) {
  return Math.round(Number(price) * Number(rate)) / 100;
}
export async function getNextReference() {
  const [properties, counter] = await Promise.all([
    getProperties(), operation('settings', 'readonly', s => s.get('reference-counter'))
  ]);
  return nextReference([...properties, {reference:'RE-' + (counter?.value || 0)}]);
}
export async function insertProperty(property) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(['properties','settings'], 'readwrite');
    const properties = tx.objectStore('properties');
    const settings = tx.objectStore('settings');
    let saved;
    const counter = settings.get('reference-counter');
    counter.onsuccess = () => {
      const all = properties.getAll();
      all.onsuccess = () => {
        const reference = nextReference([...all.result, {reference:'RE-' + (counter.result?.value || 0)}]);
        saved = {...property, reference};
        properties.add(saved);
        settings.put({id:'reference-counter', value:Number(reference.slice(3))});
      };
    };
    tx.oncomplete = () => resolve(saved);
    tx.onerror = () => reject(tx.error || new Error('تعذر إضافة الإعلان'));
    tx.onabort = () => reject(tx.error || new Error('تعذر إضافة الإعلان'));
  });
}
export function nextReference(properties) {
  const max = properties.reduce((n, p) => Math.max(n, Number(/^RE-(\d+)$/.exec(p.reference || '')?.[1]) || 0), 0);
  return 'RE-' + String(max + 1).padStart(3, '0');
}
export const DEFAULT_COMMISSION_RATE = 0.3; // 3,000 EGP per 1,000,000 EGP
export function newProperty(properties) {
  const now = new Date().toISOString();
  return {id:crypto.randomUUID(), reference:nextReference(properties), type:'', area:0, areaName:'', rooms:null, bathrooms:null, images:[], details:'', originalText:'', editedText:'', source:'', realPrice:null, publicPrice:0, commissionRate:DEFAULT_COMMISSION_RATE, commission:null, adCost:null, status:'draft', createdAt:now, updatedAt:now, publishedAt:null, publicationHistory:[]};
}
export function setStatus(property, status) {
  const now = new Date().toISOString();
  const updated = {...property, status, updatedAt:now, publicationHistory:[...(property.publicationHistory || [])]};
  if (status === 'published' && property.status !== 'published') {
    updated.publishedAt = now;
    updated.publicationHistory.push(now);
  }
  return updated;
}
export function publicProjection(p) {
  return {id:p.id, reference:p.reference, type:p.type, areaName:p.areaName, area:p.area, rooms:p.rooms, bathrooms:p.bathrooms, images:p.images || [], details:p.details, editedText:p.editedText, publicPrice:p.publicPrice, publishedAt:p.publishedAt};
}
export const TYPES = ['شقة', 'منزل', 'فيلا', 'دوبلكس', 'استوديو', 'تاون هاوس', 'أرض', 'محل تجاري', 'مكتب إداري', 'مبنى', 'أخرى'];
