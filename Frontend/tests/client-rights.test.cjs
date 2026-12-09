// SOTP-146: Client Management - Assign Client Rights: Client Rights.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

// Load .ts/.tsx sources straight from src/, with a few modules stubbed out (API client etc.).
const stubs = new Map();
const originalLoad = Module._load;
Module._load = function load(request, parent, isMain) {
  for (const [suffix, stub] of stubs) if (request.endsWith(suffix)) return stub;
  return originalLoad.call(this, request, parent, isMain);
};
for (const ext of ['.ts', '.tsx']) {
  require.extensions[ext] = (module, filename) => {
    const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
      },
      fileName: filename,
    });
    module._compile(outputText, filename);
  };
}
stubs.set('/api/clientManagement', { clientManagementApi: {} });
stubs.set('/utils/fieldValidation', { apiErrorMessage: (_e, fallback) => fallback });

const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const src = p => path.resolve(__dirname, '../src', p);
const rights = require(src('pages/ClientManagement/ClientRights.tsx'));
const matrixModule = require(src('components/PermissionMatrix/PermissionMatrix.tsx'));
const PermissionMatrix = matrixModule.default;

const flags = on => ({
  isViewPermission: on, isCreatePermission: on, isEditPermission: on, isDuplicatePermission: on,
  isUploadPermission: on, isDownloadPermission: on, isViewSensitiveInfo: on, isAccessSensitiveDoc: on,
  isApproveReject: on,
});
const screens = [
  { screenId: 1, screenCode: 'DASHBOARD', screenName: 'Dashboard', moduleId: 1, moduleName: 'Dashboard', ...flags(false) },
  { screenId: 2, screenCode: 'ACCTLANDING', screenName: 'Landing Page', moduleId: 2, moduleName: 'Accounts Maintenance', ...flags(true) },
];
const clientMgmt = { screenId: 3, screenCode: 'CLIENTMGMT_LANDING', screenName: 'Client Management', moduleId: 9, moduleName: 'Client Management', ...flags(false) };

test('section title is "<Client Name> - Rights" from the company name', () => {
  assert.equal(rights.clientRightsTitle('Provozure Insurance'), 'Provozure Insurance - Rights');
  assert.equal(rights.clientRightsTitle('  Acme  '), 'Acme - Rights');
  assert.equal(rights.clientRightsTitle(''), 'Rights');
  assert.equal(rights.clientRightsTitle(undefined), 'Rights');
});

test('Client Rights shows title, description, search and All Access only (no Read Only)', () => {
  const html = renderToStaticMarkup(React.createElement(rights.ClientRightsSection, {
    clientName: 'Provozure Insurance', permissions: screens,
  }));
  assert.match(html, /Provozure Insurance - Rights/);
  assert.match(html, /You can grant access to the system module and its sub-module for the following Company/);
  assert.match(html, /placeholder="Enter module or feature name"/);
  assert.match(html, /Dashboard/);
  assert.match(html, /Accounts Maintenance/);
  assert.equal((html.match(/aria-label="All Access"/g) || []).length, 2);
  assert.doesNotMatch(html, /Read Only/);
});

test('All Access reflects saved rights per module', () => {
  const html = renderToStaticMarkup(React.createElement(rights.ClientRightsSection, {
    clientName: 'Acme', permissions: screens,
  }));
  const toggles = [...html.matchAll(/role="switch" aria-checked="(true|false)" aria-label="All Access"/g)].map(m => m[1]);
  assert.deepEqual(toggles, ['false', 'true']); // Dashboard: none granted; Accounts Maintenance: all granted
});

test('Group Rights keeps its Read Only toggle (PermissionMatrix default unchanged)', () => {
  const html = renderToStaticMarkup(React.createElement(PermissionMatrix, { permissions: screens }));
  assert.match(html, /aria-label="Read Only"/);
});

test('View Client lists Client Rights right after Client Information, like the wizard steps', () => {
  const page = fs.readFileSync(src('pages/ClientManagementPage.tsx'), 'utf8');
  const info = page.indexOf("label: 'Client Information'");
  const clientRights = page.indexOf("label: 'Client Rights'");
  const companies = page.indexOf("label: 'Client Company Information'");
  assert.ok(info > -1 && info < clientRights && clientRights < companies);
  assert.match(page, /activeTab === 'rights' && <ClientRightsTab/);
});

test('rights API uses the tenant-scoped client endpoints', () => {
  const api = fs.readFileSync(src('api/clientManagement.ts'), 'utf8');
  assert.match(api, /api\.get<ClientRightsResponse>\('\/clients\/me\/rights'\)/);
  assert.match(api, /api\.put<ClientRightsResponse>\('\/clients\/me\/rights', \{ permissions \}\)/);
});

test('Client Management module is not shown in Client Rights', () => {
  assert.equal(rights.isClientRightsModule(clientMgmt), false);
  assert.equal(rights.isClientRightsModule(screens[0]), true);
  const html = renderToStaticMarkup(React.createElement(rights.ClientRightsSection, {
    clientName: 'Acme', permissions: [...screens, clientMgmt],
  }));
  assert.doesNotMatch(html, />Client Management</);
  assert.doesNotMatch(html, /Always granted/);
});

test('a search opens the matching modules (SOTP-146 AC5)', () => {
  const matrixSource = fs.readFileSync(src('components/PermissionMatrix/PermissionMatrix.tsx'), 'utf8');
  assert.match(matrixSource, /search=\{search\}/);
  assert.match(matrixSource, /if \(search\.trim\(\)\) setOpen\(true\)/);
});

test('Group Rights offers only what the client holds (clientAllowed)', () => {
  const limited = { ...screens[0], clientAllowed: ['isViewPermission', 'isEditPermission'] };
  assert.equal(matrixModule.isPermissionApplicable(limited, 'isViewPermission'), true);
  assert.equal(matrixModule.isPermissionApplicable(limited, 'isCreatePermission'), false);
  assert.equal(matrixModule.permissionUnavailableTitle(limited, 'isCreatePermission'),
    'This permission is not included in the Client Rights');
  // No limit configured: unchanged behaviour.
  assert.equal(matrixModule.isPermissionApplicable({ ...screens[0], clientAllowed: null }, 'isCreatePermission'), true);
  // Saving a group drops what the client does not hold.
  const save = matrixModule.normalizePermissionSave({ ...limited, ...flags(true) });
  assert.deepEqual(Object.keys(save).filter(k => save[k] === true), ['isViewPermission', 'isEditPermission']);
});

test('save message tells how many user groups were cut down', () => {
  assert.equal(rights.clientRightsSavedMessage(0), 'Client rights saved successfully.');
  assert.equal(rights.clientRightsSavedMessage(1), 'Client rights saved successfully. 1 user group was updated to match.');
  assert.equal(rights.clientRightsSavedMessage(3), 'Client rights saved successfully. 3 user groups were updated to match.');
});

test('Add Group and View Group pass the client limit into the matrix', () => {
  const add = fs.readFileSync(src('pages/AddGroupPage.tsx'), 'utf8');
  const view = fs.readFileSync(src('pages/GroupDetailPage.tsx'), 'utf8');
  assert.match(add, /clientAllowed: s\.clientAllowed/);
  assert.match(view, /clientAllowed: s\.clientAllowed/);
  assert.match(view, /\{ \.\.\.saved, clientAllowed: s\.clientAllowed \}/);
});

// SOTP-147: Client Rights - View/Edit.
test('read-only Client Rights shows the pencil and disables the All Access toggles', () => {
  const html = renderToStaticMarkup(React.createElement(rights.ClientRightsSection, {
    clientName: 'Acme', permissions: screens, readOnly: true, onEdit: () => {},
  }));
  assert.match(html, /aria-label="Edit client rights"/);
  const toggles = [...html.matchAll(/<button[^>]*aria-label="All Access"[^>]*>/g)].map(m => m[0]);
  assert.equal(toggles.length, 2);
  assert.ok(toggles.every(b => /disabled=""/.test(b)), 'All Access toggles disabled in view mode');
});

test('edit mode hides the pencil and enables the All Access toggles', () => {
  const html = renderToStaticMarkup(React.createElement(rights.ClientRightsSection, {
    clientName: 'Acme', permissions: screens, readOnly: false, onEdit: () => {},
  }));
  assert.doesNotMatch(html, /aria-label="Edit client rights"/);
  const toggles = [...html.matchAll(/<button[^>]*aria-label="All Access"[^>]*>/g)].map(m => m[0]);
  assert.equal(toggles.length, 2);
  assert.ok(toggles.every(b => !/disabled=""/.test(b)));
});

test('View on User Management and User Groups Management is locked on in Client Rights', () => {
  const um = { ...screens[0], screenId: 7, moduleName: 'User Management' };
  const ugm = { ...screens[0], screenId: 8, moduleName: 'User Groups Management' };
  assert.equal(rights.isClientRightLocked(um, 'isViewPermission'), true);
  assert.equal(rights.isClientRightLocked(ugm, 'isViewPermission'), true);
  assert.equal(rights.isClientRightLocked(um, 'isEditPermission'), false);
  assert.equal(rights.isClientRightLocked(screens[0], 'isViewPermission'), false);
  const saved = matrixModule.normalizePermissionSave(um, rights.isClientRightLocked);
  assert.equal(saved.isViewPermission, true);
  assert.equal(saved.isEditPermission, false);
});
