// SOTP-146: User Management "User Rights" only offer what the client holds in Client Rights.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const originalLoad = Module._load;
Module._load = function load(request, parent, isMain) {
  if (request.endsWith('/api/users')) return { sanitizePermissions: p => p };
  if (request.endsWith('/components/ui/SearchBits')) return { NoMatchFound: () => null };
  if (request.endsWith('/api/distribution')) return { distributionApi: {} };
  return originalLoad.call(this, request, parent, isMain);
};
for (const ext of ['.ts', '.tsx']) {
  require.extensions[ext] = (module, filename) => {
    const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
      fileName: filename,
    });
    module._compile(outputText, filename);
  };
}
const grid = require(path.resolve(__dirname, '../src/pages/UserForm/PermissionsGrid.tsx'));

test('a permission is allowed when the client is not limited', () => {
  assert.equal(grid.isClientAllowed({ clientAllowed: null }, 'isEditPermission'), true);
  assert.equal(grid.isClientAllowed({}, 'isEditPermission'), true);
});

test('a permission outside Client Rights is not allowed', () => {
  const screen = { clientAllowed: ['isViewPermission'] };
  assert.equal(grid.isClientAllowed(screen, 'isViewPermission'), true);
  assert.equal(grid.isClientAllowed(screen, 'isEditPermission'), false);
});

test('the modules API keeps clientAllowed for each screen', () => {
  const api = fs.readFileSync(path.resolve(__dirname, '../src/api/users.ts'), 'utf8');
  assert.match(api, /clientAllowed: Array\.isArray\(screen\.clientAllowed\)/);
});

// Distribution "Assigned Rights" uses the same rule.
const assign = require(path.resolve(__dirname, '../src/pages/DistributionManagement/AssignRightsPage.tsx'));

test('Assigned Rights: a permission outside Client Rights cannot be ticked', () => {
  assert.equal(assign.isFeaturePermAllowed({ allowed: null }, 'edit'), true);
  assert.equal(assign.isFeaturePermAllowed({}, 'edit'), true);
  assert.equal(assign.isFeaturePermAllowed({ allowed: ['view'] }, 'view'), true);
  assert.equal(assign.isFeaturePermAllowed({ allowed: ['view'] }, 'edit'), false);
});

test('Assigned Rights screen reads client_allowed from the screens API', () => {
  const page = fs.readFileSync(path.resolve(__dirname, '../src/pages/DistributionManagement/ViewIntermediaryPage.tsx'), 'utf8');
  assert.ok(page.includes('sc?.client_allowed'));
});
