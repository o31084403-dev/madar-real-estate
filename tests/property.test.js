import test from 'node:test';
import assert from 'node:assert/strict';
import {nextReference, newProperty, setStatus, calculateCommission, publicProjection} from '../js/data.js';
import {filterPublic, filterPrivate} from '../js/filters.js';
import {fetchPublicListings} from '../js/supabase.js';

test('references advance and retain at least three digits', () => {
  assert.equal(nextReference([]), 'RE-001');
  assert.equal(nextReference([{reference:'RE-009'}, {reference:'RE-012'}, {reference:'other'}]), 'RE-013');
  assert.equal(nextReference([{reference:'RE-999'}]), 'RE-1000');
});
test('commission follows the percentage formula', () => {
  assert.equal(calculateCommission(1000000, 0.3), 3000);
  assert.equal(calculateCommission(12345, 1.5), 185.18);
  assert.equal(calculateCommission(0, 5), 0);
});
test('publication dates and history are preserved through republication', () => {
  const original = newProperty([]);
  assert.equal(original.status, 'draft');
  assert.equal(original.publishedAt, null);
  const published = setStatus(original, 'published');
  assert.equal(published.publicationHistory.length, 1);
  assert.equal(published.publishedAt, published.publicationHistory[0]);
  const draft = setStatus(published, 'draft');
  const again = setStatus(draft, 'published');
  assert.equal(again.publicationHistory.length, 2);
  assert.equal(again.createdAt, original.createdAt);
  assert.equal(setStatus(again, 'published').publicationHistory.length, 2);
});
const listings = [
  {id:'a', reference:'RE-001', type:'شقة', areaName:'المعادي', area:120, rooms:3, bathrooms:2, publicPrice:900000, realPrice:850000, status:'published', source:'المكتب', createdAt:'2026-01-01T10:00:00Z'},
  {id:'b', reference:'RE-002', type:'فيلا', areaName:'الشيخ زايد', area:250, rooms:4, bathrooms:3, publicPrice:2000000, realPrice:1900000, status:'draft', source:'مباشر', createdAt:'2026-01-02T10:00:00Z'}
];
test('public filters combine region, property type and maximum budget', () => {
  const publicRows = listings.map(publicProjection);
  assert.deepEqual(filterPublic(publicRows, {areaName:'المعادي', type:'شقة', maxPrice:'1000000'}).map(p => p.id), ['a']);
  assert.deepEqual(filterPublic(publicRows, {type:'شقة', maxPrice:'800000'}), []);
  assert.deepEqual(filterPublic(publicRows, {areaName:'الشيخ', type:'فيلا'}).map(p => p.id), ['b']);
});
test('workspace filters combine status, source, date and price', () => {
  assert.deepEqual(filterPrivate(listings, {reference:'002', status:'draft', source:'مباشر', createdDate:'2026-01-02', minPrice:'1800000'}).map(p => p.id), ['b']);
  assert.deepEqual(filterPrivate(listings, {status:'published', source:'مباشر'}), []);
});
test('public feed is optional and maps the expected listing fields', async t => {
  assert.equal(await fetchPublicListings({}), null);
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url.pathname, '/rest/v1/public_listings');
    return {ok:true, json:async () => [{id:'a', area_name:'المعادي', public_price:900000, edited_text:'نص', published_at:'2026-01-01'}]};
  });
  const result = await fetchPublicListings({supabaseUrl:'https://example.supabase.co', publicKey:'test-public-key'});
  assert.equal(result[0].areaName, 'المعادي');
  assert.equal(result[0].publicPrice, 900000);
});
