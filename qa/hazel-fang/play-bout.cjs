// Continue the live Fang round using only normal player touch controls.
// Clock/health reads decide when to punch, while the renderer and match run normally.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function readSave() {
  const store = window.ringfighterGame.store, g = store.game();
  return {
    account: store.current().id, wallet: window.GameDomain.wallet(g), missions: g.adventure.missions,
    done: g.adventure.story.done, rewardCoins: window.GameDomain.storyRewards.market_robber,
    receipts: g.ledger.filter(r => r.id === 'story:market_robber' || r.storyStep === 'market_robber'),
    ledgerIds: g.ledger.map(r => r.id)
  };
}

function sample() {
  const view = window.app.engine.arena?.fightView;
  const m = view?.match, me = view?.careerEntry?.species, foe = me === 'lion' ? 'rabbit' : 'lion';
  const film = window.DreamScenes?.debug, w = window.FreeWalk;
  const s = w?.playing && w.snapshot();
  const target = s?.s && w.qa.town?.targets?.market_stall;
  return {
    at: Math.round(performance.now()), dialogs: [...document.querySelectorAll('dialog[open]')].map(d => d.className),
    map: !!document.querySelector('.adv-live-map') || !!s?.mapOpen,
    fight: m && { name: view.careerEntry?.opponentName, me, phase: m.phase, roundTime: m.roundTime,
      condition: [m.fighters[me]?.condition, m.fighters[foe]?.condition], queued: m.playerQueue?.length,
      finisher: m.finisherState(me)?.status, burst: m.burstState(me)?.status, simTime: m.time,
      totals: m.totals[me], result: m.result && { winner: m.result.winner, method: m.result.method } },
    movie: film && { id: film.id, phase: film.phase, t: film.t, waiting: film.waiting,
      line: film.lineIndex, skipped: !!film.skipping },
    walk: s && { busy: s.busy, position: s.s, distanceToHazel: target && Math.hypot(s.s.x-target.x, s.s.z-target.z),
      objective: w.storyPlan().step, target: s.destination, goal: s.goal }
  };
}

async function playBout(page, {out, timeoutMs = 1800000}) {
  const result = { status: 'PARTIAL', outcome: null, checkpoint: 'active Fang bout', touches: [], timeline: [] };
  const file = name => path.join(out, name);
  const write = () => fs.writeFileSync(file('bout.json'), JSON.stringify(result, null, 2));
  const exportSave = async name => fs.writeFileSync(file(name), await page.evaluate(() => ringfighterGame.store.export()));
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  let lastProgress = 0, seq = 0, lastLabel = '', lastLine = -1;
  try {
    result.before = await page.evaluate(readSave);
    await exportSave('pre-bout-career.json');
    assert.equal(result.before.receipts.length, 0, 'expected a first attempt at earning the market reward');
    await page.evaluate(() => {
      const proof = window.hazelRewardProbe = { maxTime: 0, skipped: false, frames: 0, inputs: [] };
      function sampleReward() {
        const movie = window.DreamScenes?.debug;
        if (movie?.id === 'dream_market_reward') {
          proof.frames++; proof.maxTime = Math.max(proof.maxTime, movie.t);
          proof.skipped ||= !!movie.skipping;
        }
        proof.frame = requestAnimationFrame(sampleReward);
      }
      proof.tap = ev => {
        if (ev.pointerType === 'touch' && ev.isTrusted)
          proof.inputs.push({ at: Math.round(performance.now()), target: ev.target.closest('button')?.dataset.pad || ev.target.closest('button')?.id || ev.target.className });
      };
      document.addEventListener('pointerdown', proof.tap, true);
      sampleReward();
    });
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const s = await page.evaluate(sample), m = s.fight, f = s.movie;
      const label = [m?.phase, f?.id, f?.phase, s.walk?.busy, s.dialogs.join(',')].join('|');
      if (label !== lastLabel || Date.now() - lastProgress >= 5000) {
        result.timeline.push(s); lastLabel = label; lastProgress = Date.now(); write();
      }
      assert.ok(!s.map && !s.dialogs.some(d => /first-menu|game-home/.test(d)), 'unexpected Home or map after Fang');
      if (m?.result && !result.outcome) {
        result.outcome = m.result.winner == null ? 'draw' : m.result.winner === m.me ? 'win' : 'loss';
        result.verdict = m; result.checkpoint = 'bout ended'; write();
      }
      if (f && f.id !== 'dream_market_reward') throw Error('Unexpected film after Fang: ' + f.id);
      if (f?.phase === 'play') {
        result.checkpoint = 'Hazel reward playing';
        if (f.waiting && f.line !== lastLine) {
          const next = page.locator('dialog.dream-scene[open] .dream-sub[data-wait="true"]');
          const box = await next.boundingBox();
          if (box && box.height > 0) {
            // The visible subtitle has pointer-events:none. A touch there is
            // deliberately handled by the film dialog below the subtitle.
            await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
            result.touches.push({at: s.at, control:'reward dialogue', line:f.line, filmTime:f.t}); lastLine = f.line; write();
          }
        }
      } else if (s.walk && !s.walk.busy && s.walk.position) {
        result.return = s.walk;
        assert.ok(result.outcome, 'round returned without an observed result');
        assert.ok(Number.isFinite(s.walk.distanceToHazel) && s.walk.distanceToHazel < 6, 'return should be at Hazel’s market');
        result.after = await page.evaluate(readSave);
        assert.equal(result.after.account, result.before.account);
        const won = result.outcome === 'win';
        const earned = result.after.done.filter(step => step === 'market_robber').length;
        assert.equal(earned, won ? 1 : 0);
        assert.equal(result.after.receipts.length, won ? 1 : 0);
        assert.equal(s.walk.objective, won ? 'buy_heavy_bag' : 'market_robber');
        if (won) {
          assert.equal(s.walk.target, 'otto');
          assert.equal(result.after.receipts[0].coins, result.before.rewardCoins);
        } else {
          assert.deepEqual(result.after.done, result.before.done);
          assert.deepEqual(result.after.missions, result.before.missions);
        }
        // Career participation may also earn a legitimate fight award on either result.
        result.newTransactions = await page.evaluate(ids => ringfighterGame.store.game().ledger.filter(r => !ids.includes(r.id)), result.before.ledgerIds);
        assert.equal(result.after.wallet.coins - result.before.wallet.coins, result.newTransactions.reduce((n,r) => n + r.coins, 0));
        const reward = await page.evaluate(() => ({ frames: hazelRewardProbe.frames, maxTime: hazelRewardProbe.maxTime, skipped: hazelRewardProbe.skipped,
          duration: DreamCore.variant('dream_market_reward').duration, inputs: hazelRewardProbe.inputs }));
        result.reward = reward;
        if (won) assert.ok(reward.frames && reward.maxTime >= reward.duration - .06 && !reward.skipped, 'reward film reached its authored end');
        else assert.equal(reward.frames, 0, 'non-winning result should not play the reward');
        const street = page.locator('dialog.free-walk[open]');
        const zoomBefore = await page.evaluate(() => FreeWalk.snapshot().zoom);
        await street.locator('.fw-zoom button').first().tap();
        await page.waitForFunction(z => Math.abs(FreeWalk.snapshot().zoom-z) > .01, zoomBefore, {timeout:30000});
        result.streetInput = { control:'zoom', before:zoomBefore, after:await page.evaluate(() => FreeWalk.snapshot().zoom) };
        assert.deepEqual(await page.evaluate(readSave), result.after, 'street input preserves earned progress');
        result.checkpoint = 'returned to Hazel’s market and delivered street touch'; result.status = 'PASS'; break;
      } else if (m?.phase === 'round' && !m.result && !f && m.queued < 2) {
        assert.equal(m.name, 'Fang');
        const choices = ['straight','straight','hook','uppercut'];
        let control = choices[seq % choices.length], selector = '#fighterPad [data-pad="' + control + '"]';
        if (m.finisher === 'ready') { control = 'finisher'; selector = '.fp-finisher'; }
        else if (m.burst === 'ready') { control = 'burst'; selector = '#burstControl'; }
        const key = page.locator(selector);
        if (await key.isVisible() && await key.isEnabled()) {
          // Tap the actual on-screen button. The pointer handler decides whether this action is legal now.
          const b = await key.boundingBox();
          if (b) {
            await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);
            result.touches.push({at:s.at, control, roundTime:m.roundTime}); seq++;
          }
        }
      }
      await pause(220);
    }
    if (result.status === 'PARTIAL') result.reason = 'wall-clock budget expired at ' + result.checkpoint;
  } catch (error) {
    result.status = 'FAIL'; result.reason = String(error);
  } finally {
    try {
      await exportSave('post-bout-career.json');
      await page.evaluate(() => { const p = window.hazelRewardProbe; if (p) { cancelAnimationFrame(p.frame); document.removeEventListener('pointerdown',p.tap,true); delete window.hazelRewardProbe; } });
    } catch (error) { result.exportError = String(error); }
    write();
  }
  return result;
}

module.exports = async ({page, report}) => playBout(page, {out: report.out || process.argv[3]});
module.exports.playBout = playBout;
