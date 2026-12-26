// Checks one Codex task. Needs only Node 18 or newer and git, no installs. Changes nothing.
//   node CODEX_TASKS/check.mjs 11     must end with "PASS task-11"
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE);
const tasks = JSON.parse(fs.readFileSync(path.join(HERE, 'checks', 'tasks.json'), 'utf8')), id = process.argv[2], task = tasks[id];
if (!task) { console.log(`Usage: node CODEX_TASKS/check.mjs NN, with NN one of ${Object.keys(tasks).join(', ')}`); process.exit(2); }
const errors = [], bad = m => errors.push(m);
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).toString();
const text = f => { try { return fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n'); } catch { return null; } };
const given = `CODEX_TASKS/checks/task-${id}.test.cjs`, status = `CODEX_TASKS/status/task-${id}.md`, mine = [task.file, task.test, status];
const run = (file, env = {}) => spawnSync(process.execPath, [file], { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8', timeout: 120000 });
const reason = r => ((r.stderr || '') + (r.stdout || '')).split('\n').find(l => /Error/.test(l) && !/^\s+(throw|at) /.test(l)) || `exit ${r.status}`;

// The commit this task started from.
let base = null;
for (const ref of ['origin/codex-tasks', 'refs/heads/codex-tasks']) if (!base) { try { base = git('merge-base', 'HEAD', ref).trim(); } catch { /* try the next one */ } }
if (!base) { try { base = git('log', '-1', '--format=%H', '--', 'CODEX_TASKS/checks/tasks.json').trim(); } catch { /* reported below */ } }
if (!base) { console.log('PROBLEM: the starting commit of codex-tasks was not found.\nFAIL task-' + id); process.exit(1); }

// 1. Only the three files of this task may change.
const changed = new Set(git('status', '--porcelain', '--no-renames', '-uall', '-z').split('\0').filter(Boolean).map(l => l.slice(3)));
for (const f of git('diff', '--name-only', '--no-renames', '-z', base, 'HEAD').split('\0').filter(Boolean)) changed.add(f);
for (const f of changed) if (!mine.includes(f)) bad(`this file is not part of the task: ${f}`);

// 2. The test was copied unchanged, fails on the old file and passes on the new one.
if (text(task.test) === null) bad(`missing file: ${task.test}`);
else if (text(task.test) !== text(given)) bad(`${task.test} is not an exact copy of ${given}`);
const old = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'codex-task-')), path.basename(task.file));
fs.writeFileSync(old, execFileSync('git', ['-C', ROOT, 'show', `${base}:${task.file}`], { maxBuffer: 1e8 }));
const before = run(given, { CODEX_FILE: old }), after = run(given);
fs.rmSync(path.dirname(old), { recursive: true, force: true });
if (before.status === 0) bad('the test passes on the old file too, so it proves nothing');
if (after.status !== 0) bad(`the test fails: ${reason(after)}`);

// 3. The file holds exactly the change that the task gives, and nothing else.
if (after.status === 0 && createHash('sha256').update(text(task.file)).digest('hex') !== task.result)
  bad(`${task.file} works, but it isn't exactly the text of the task. Compare "git diff ${base.slice(0, 10)} -- ${task.file}" with the task file, letter by letter, spaces too`);

// 4. The older tests of this file still pass.
for (const t of task.related) { const r = run(t); if (r.status !== 0) bad(`${t} fails: ${reason(r)}`); }

// 5. The status line.
const line = text(status);
if (line === null) bad(`missing file: ${status}`);
else if (line.trim() !== `DONE task-${id}`) bad(`${status} must hold only this line: DONE task-${id}`);

for (const e of errors) console.log('PROBLEM: ' + e);
if (!errors.length) console.log(`The test fails on the old file and passes on the new one. ${task.related.length} older test(s) pass. No other file changed.`);
console.log((errors.length ? 'FAIL' : 'PASS') + ` task-${id}`);
process.exit(errors.length ? 1 : 0);
