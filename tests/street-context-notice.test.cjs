'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { runInNewContext } = require('node:vm');

test('an in-place WebGL restore does not hide the next same-kind street context-loss notice', () => {
  const file = process.env.GOTR_NOTICE_SOURCE || path.join(__dirname, '../adventure/free-walk/free-walk.js');
  const source = readFileSync(file, 'utf8');
  const start = source.indexOf('    function hideNotice(');
  const end = source.indexOf("    paintNotice('loading');", start);
  assert.ok(start >= 0 && end > start, 'run the production show/hide functions unchanged');
  const fake = {
    notice: { hidden: false, dataset: {}, classList: { toggle() {} } },
    noticeTitle: {}, progress: { setAttribute() {} }, percent: {},
    loadingTitle: () => '', noticeText: kind => kind, R: { waitArt: { setActive() {} } }
  };
  runInNewContext(source.slice(start, end) + ';globalThis.loss = () => paintNotice("lost");globalThis.restore = hideNotice;', fake);
  for (const pass of [1, 2]) {
    fake.loss();
    assert.equal(fake.notice.hidden, false, 'show loss notice on cycle ' + pass);
    assert.equal(fake.notice.dataset.phase, 'lost');
    fake.restore();
    assert.equal(fake.notice.hidden, true);
  }
});
