import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBudget} from '../js/budget.js';
import {filterPublic} from '../js/filters.js';

test('accepts Arabic words and Egyptian variants', () => {
  for (const [input, expected] of [
    ['ثلاثة مليون', 3000000], ['تلاته مليون', 3000000], ['مليون ونص', 1500000],
    ['مليون وربع', 1250000], ['مليونين ونص', 2500000], ['نص مليون', 500000],
    ['ثلاثة مليون وخمسمية ألف جنيه', 3500000], ['خمسين ألف', 50000],
    ['مليون ومئتين ألف', 1200000], ['حوالي تلاتة مليون', 3000000]
  ]) assert.equal(parseBudget(input), expected, input);
});
test('accepts Arabic and Latin digits with scales and separators', () => {
  for (const [input, expected] of [
    ['٣ مليون', 3000000], ['٣٬٠٠٠٬٠٠٠', 3000000], ['3,000,000', 3000000],
    ['١٫٥ مليون', 1500000], ['1.5 مليون', 1500000], ['۵۰۰ ألف', 500000],
    ['3000000 جنيه', 3000000], ['0', 0],
    ['5مليون و300الف', 5300000], ['5مليون و300ألف', 5300000],
    ['٥مليون و٣٠٠ألف', 5300000], ['5مليون300الف', 5300000],
    ['1.5مليون', 1500000], ['300الف جنيه', 300000]
  ]) assert.equal(parseBudget(input), expected, input);
});
test('rejects unrecognized budget text', () => {
  for (const input of ['', 'مش عارف', 'ثلاثة عقارات', '-300', 'مليون مليون']) {
    assert.equal(parseBudget(input), null, input);
  }
});
test('parsed budget works with public listing filters', () => {
  const rows = [{areaName:'الجامعة', type:'شقة', publicPrice:2800000}, {areaName:'الجامعة', type:'شقة', publicPrice:3500000}];
  assert.deepEqual(filterPublic(rows, {areaName:'الجامعة', type:'شقة', maxPrice:parseBudget('ثلاثة مليون')}), [rows[0]]);
});
