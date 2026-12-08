// SOTP-177 / SOTP-191 / SOTP-198: Client Company Products rules.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 }, fileName: filename,
  });
  module._compile(outputText, filename);
};
const rules = require(path.resolve(__dirname, '../src/pages/ClientManagement/productAccess.ts'));

const lob = (over = {}) => ({
  productId: 1, productName: 'Auto', category: 'Personal', subProducts: [], selectedSubProductCount: 0,
  jurisdictionCount: 0, jurisdictions: [], ...over,
});
const subs = n => Array.from({ length: n }, (_, i) => ({ id: i + 1, subProductName: `S${i + 1}`, isSelected: false }));

test('jurisdictions are states for US companies and provinces for Canadian ones', () => {
  assert.deepEqual(rules.jurisdictionCountry('Canada'), { code: 'CA', label: 'Provinces' });
  assert.deepEqual(rules.jurisdictionCountry(' canada '), { code: 'CA', label: 'Provinces' });
  assert.deepEqual(rules.jurisdictionCountry('United States'), { code: 'US', label: 'States' });
  assert.deepEqual(rules.jurisdictionCountry(null), { code: 'US', label: 'States' });
});

test('minimum one jurisdiction message', () => {
  assert.equal(rules.JURISDICTION_MIN_ERROR, 'Minimum 1 Jurisdiction required');
});

test('LOB with sub-products is selected only when a sub-product is selected', () => {
  assert.equal(rules.isLobSelected(lob({ subProducts: subs(2), selectedSubProductCount: 0 })), false);
  assert.equal(rules.isLobSelected(lob({ subProducts: subs(2), selectedSubProductCount: 1 })), true);
});

test('LOB without sub-products follows the API isSelected flag', () => {
  assert.equal(rules.isLobSelected(lob({ isSelected: true })), true);
  assert.equal(rules.isLobSelected(lob({ isSelected: false })), false);
  assert.equal(rules.isLobSelected(lob()), false);
  assert.equal(rules.hasSubProducts(lob()), false);
});

test('footer totals count selected LOBs and sub-products across all tabs', () => {
  const totals = rules.productTotals([
    lob({ productId: 1, subProducts: subs(3), selectedSubProductCount: 2, isSelected: true }),
    lob({ productId: 2, category: 'Commercial', isSelected: true }),
    lob({ productId: 3, category: 'Specialty', subProducts: subs(1), selectedSubProductCount: 0, isSelected: false }),
  ]);
  assert.deepEqual(totals, { lineOfBusiness: 2, subProducts: 2 });
});
