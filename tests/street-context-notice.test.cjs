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
    noticeTitle: {}, mapActions: { hidden: true }, mapRetry: { hidden: true }, progress: { setAttribute() {} }, percent: {},
    loadingTitle: () => '', noticeText: kind => kind, R: { waitArt: { setActive() {} } }
  };
  runInNewContext(source.slice(start, end) + ';globalThis.loss = () => paintNotice("lost");globalThis.restore = hideNotice;globalThis.mapBad = () => paintNotice("mapUnavailable");', fake);
  for (const pass of [1, 2]) {
    fake.mapBad();
    assert.equal(fake.mapActions.hidden, false, 'show manual map recovery on cycle ' + pass);
    fake.loss();
    assert.equal(fake.mapActions.hidden, true, 'graphics loss hides map recovery buttons');
    assert.equal(fake.notice.hidden, false, 'show loss notice on cycle ' + pass);
    assert.equal(fake.notice.dataset.phase, 'lost');
    fake.restore();
    assert.equal(fake.notice.hidden, true);
  }
  fake.R.resolveMapRecovery = () => {};
  fake.mapBad();
  fake.loss();
  assert.equal(fake.mapActions.hidden, false, 'a pending map retry keeps the exit reachable');
  assert.equal(fake.mapRetry.hidden, true, 'do not start retry while the renderer is lost');
});
