const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');

test('billing client exposes hosted Tranzpay initiation, status and receipt contracts', () => {
  const api = read('src/api/distribution.ts');
  assert.match(api, /initiateTranzpay/);
  assert.match(api, /tranzpay\/status/);
  assert.match(api, /getReceipt/);
});

test('make-payment page uses hosted checkout without card or bank inputs', () => {
  const page = read('src/pages/BillingManagement/MakePayment/index.tsx');
  assert.match(page, /Pay Now with Tranzpay/);
  assert.match(page, /does not collect or store card or bank-account details/);
  assert.doesNotMatch(page, /name=["'](?:cardNumber|cvv|accountNumber|routingNumber)["']/i);
});
