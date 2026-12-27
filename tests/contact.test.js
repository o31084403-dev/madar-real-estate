import test from 'node:test';
import assert from 'node:assert/strict';
import {whatsappNumber, whatsappLink} from '../js/contact.js';

test('formats Egyptian and international WhatsApp numbers', () => {
  assert.equal(whatsappNumber('٠١٠ ١٢٣٤ ٥٦٧٨'), '201012345678');
  assert.equal(whatsappNumber('+20 10 1234 5678'), '201012345678');
  assert.equal(whatsappNumber('0020 10 1234 5678'), '201012345678');
  assert.equal(whatsappNumber(''), '');
  assert.equal(whatsappNumber('123'), '');
});
test('includes the listing text in the WhatsApp message', () => {
  const link = new URL(whatsappLink('01012345678', 'إعلان شقة\nالمنصورة'));
  assert.equal(link.pathname, '/201012345678');
  assert.equal(link.searchParams.get('text'), 'إعلان شقة\nالمنصورة');
  assert.equal(whatsappLink('', 'text'), '');
});
