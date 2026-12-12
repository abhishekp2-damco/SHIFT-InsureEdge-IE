// Go-Live code review CR-7: the uploaded cancel notice must match the form that is submitted.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.resolve(__dirname, '../src/pages/PolicySummaryPage.tsx'), 'utf8');

test('Changing a value the cancel notice was filled in for clears the uploaded notice', () => {
  assert.match(
    source,
    /useEffect\(\(\) => \{\s*setCancelNotice\(null\);\s*\}, \[cancellationEffectiveDate, requestedBy, reasonOfCancellation, otherReason\]\);/,
  );
});

test('Submit still requires an uploaded cancel notice', () => {
  assert.match(source, /if \(!cancelNotice\) \{ setNoticeRequiredMessage\(CANCEL_NOTICE_REQUIRED_MESSAGE\); return; \}/);
  assert.match(source, /cancelNoticeDocumentId: cancelNotice\.id/);
});
