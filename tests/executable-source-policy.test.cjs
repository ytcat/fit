'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');

for (const file of ['index.html', 'chapter1-roam.html']) {
  test(file + ' keeps executable sources scoped and hashes current', () => {
    const html = readFileSync(join(__dirname, '..', file), 'utf8').replace(/\r\n?/g, '\n');
    const policy = /<meta\b[^>]*http-equiv="Content-Security-Policy"\s+content="([^"]+)"[^>]*>/i.exec(html);
    assert.ok(policy, 'missing CSP');
    const firstResource = /<(?:script|link|iframe)\b/i.exec(html);
    assert.ok(firstResource && policy.index < firstResource.index, 'policy must precede initial executable and resource tags');
    const directives = new Map(policy[1].split(';').map(part => {
      const [key, ...values] = part.trim().split(/\s+/);
      return [key, values];
    }));
    const scriptSrc = directives.get('script-src');
    assert.ok(scriptSrc && !scriptSrc.some(token => ['*', "'unsafe-inline'", "'unsafe-eval'", "'wasm-unsafe-eval'", 'data:', 'blob:'].includes(token)));
    const inline = [];
    for (const [, attrs, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
      const external = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attrs);
      if (external) assert.ok(/^\.\/(?!\/)/.test(external[1]), 'unexpected external script: ' + external[1]);
      else inline.push("'sha256-" + createHash('sha256').update(body).digest('base64') + "'");
    }
    assert.deepEqual(scriptSrc, file === 'index.html' ? ["'self'", ...inline] : inline);
    for (const key of ['object-src', 'base-uri', 'form-action']) assert.deepEqual(directives.get(key), ["'none'"], key);
    if (file === 'index.html') {
      for (const key of ['worker-src', 'child-src']) assert.deepEqual(directives.get(key), ["'self'"], key);
      for (const key of ['script-src-attr', 'frame-src']) assert.deepEqual(directives.get(key), ["'none'"], key);
      assert.deepEqual(directives.get('connect-src'), ["'self'", 'blob:', 'data:']);
    } else {
      assert.deepEqual(directives.get('default-src'), ["'none'"]);
    }
  });
}
