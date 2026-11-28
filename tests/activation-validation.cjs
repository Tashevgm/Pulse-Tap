const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync('lib/activation-validation.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const validation = {};
new Function('exports', compiled)(validation);
const { validateDestination, validateAccount } = validation;
const review = 'https://g.page/r/CTGvdgjystgaEBM/review';
test('Google review links preserve path/query and trim surrounding whitespace', () => {
  for (const url of [review, 'https://search.google.com/local/writereview?placeid=ChIJ123', 'https://maps.app.goo.gl/abc123?g_st=ic']) {
    assert.deepEqual(validateDestination(` \n${url} \t`), { url });
  }
  assert.equal(validateDestination(review.replace('https://', '')).url, review);
});
test('blank, malformed, unsupported and credential-bearing URLs are rejected', () => {
  for (const value of ['', '   ', 'not a url', 'https://', 'javascript:alert(1)', 'ftp://example.com', 'https://user:pass@example.com', 'https://example .com']) assert.ok(validateDestination(value).error, value);
});
test('signup reports each invalid field', () => {
  assert.deepEqual(Object.keys(validateAccount({})), ['name', 'email', 'password']);
  assert.deepEqual(Object.keys(validateAccount({ name: 'A', email: 'bad', password: 'short' })), ['email', 'password']);
  assert.deepEqual(validateAccount({ name: 'Test', email: ' test@example.com ', password: 'password123' }), {});
});
