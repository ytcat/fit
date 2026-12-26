// Checks one Codex task. Needs only Node 18 or newer, no installs.
//   node CODEX_TASKS/check.mjs 01            full check: must end with "PASS"
//   node CODEX_TASKS/check.mjs 01 --partial  check of unfinished work (some rows may be missing)
//   node CODEX_TASKS/check.mjs 01 --rows     print the rows to fill in, with the line where each one starts
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(HERE);
const [id, ...flags] = process.argv.slice(2), partial = flags.includes('--partial');
if (!/^0[1-7]$/.test(id || '')) { console.log('Usage: node CODEX_TASKS/check.mjs 01 [--partial | --rows]'); process.exit(2); }
const list = JSON.parse(fs.readFileSync(path.join(HERE, 'lists', `task-${id}.json`), 'utf8'));
const out = path.join(HERE, 'results', `task-${id}`);
const errors = [], notes = [], bad = m => errors.push(m);
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 }).toString();
const cache = new Map();
const text = f => { if (!cache.has(f)) cache.set(f, fs.readFileSync(path.join(ROOT, f), 'utf8')); return cache.get(f); };
const flat = s => s.replace(/\s+/g, ' ').trim();

if (flags.includes('--rows')) {
  for (const r of list.rows || list.sounds) console.log(r.id + '  ' + (r.start || r.seconds + ' s'));
  process.exit(0);
}

// 1. Nothing outside this task's own result folder and status file may change.
const mine = f => f.startsWith(`CODEX_TASKS/results/task-${id}/`) || f === `CODEX_TASKS/status/task-${id}.md`;
const changed = new Set(git('status', '--porcelain', '-uall', '-z').split('\0').filter(Boolean).map(l => l.slice(3)));
let base = null;
for (const ref of ['origin/codex-tasks', 'refs/heads/codex-tasks']) if (!base) { try { base = git('merge-base', 'HEAD', ref).trim(); } catch { /* try the next one */ } }
if (base) for (const f of git('diff', '--name-only', '-z', base, 'HEAD').split('\0').filter(Boolean)) changed.add(f);
else notes.push('The branch codex-tasks was not found here, so only uncommitted changes were checked for stray files.');
for (const f of changed) if (!mine(f)) bad(`File changed outside this task: ${f}`);

// 2. The result itself.
if (list.type === 'rows') checkRows(); else checkSounds();

function checkRows() {
  const file = path.join(out, 'result.json');
  if (!fs.existsSync(file)) return bad(`Missing file: CODEX_TASKS/results/task-${id}/result.json`);
  let data; try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return bad('result.json is not valid JSON: ' + e.message); }
  if (data.task !== id) bad(`"task" must be "${id}"`);
  if (!Array.isArray(data.rows)) return bad('"rows" must be a list');
  const want = list.rows.map(r => r.id), got = data.rows.map(r => r.id);
  for (const x of got) if (!want.includes(x)) bad(`Row not in the list: ${x}`);
  for (const x of new Set(got)) if (got.filter(y => y === x).length > 1) bad(`Row given twice: ${x}`);
  const missing = want.filter(x => !got.includes(x));
  if (missing.length && !partial) bad(`Missing rows: ${missing.join(', ')}`);
  if (missing.length && partial) notes.push(`Still to do: ${missing.join(', ')}`);
  let unknown = 0;
  for (const row of data.rows) {
    const allowed = Object.keys(list.fields).concat('id', 'evidence');
    for (const k of Object.keys(row)) if (!allowed.includes(k)) bad(`${row.id}: extra field "${k}"`);
    for (const [k, rule] of Object.entries(list.fields)) {
      const v = row[k];
      if (typeof v !== 'string' || !v.trim()) { bad(`${row.id}: "${k}" is missing or empty`); continue; }
      if (v.startsWith('UNKNOWN')) { unknown++; if (!/^UNKNOWN: \S+:\d+ \S/.test(v)) bad(`${row.id}: "${k}" must read "UNKNOWN: file:line reason"`); continue; }
      if (v === 'NONE') { if (rule.none === false) bad(`${row.id}: "${k}" can't be NONE`); continue; }
      if (rule.oneOf && !rule.oneOf.includes(v)) bad(`${row.id}: "${k}" must be one of: ${rule.oneOf.join(', ')}`);
      if (rule.max && v.length > rule.max) bad(`${row.id}: "${k}" is longer than ${rule.max} characters`);
      if (rule.copy) for (const part of v.split(' || ')) if (!list.files.some(f => flat(text(f)).includes(flat(part)))) bad(`${row.id}: "${k}" is not an exact copy from the files: ${part.slice(0, 80)}`);
    }
    if (!Array.isArray(row.evidence) || !row.evidence.length) { bad(`${row.id}: "evidence" is empty`); continue; }
    for (const e of row.evidence) {
      if (!list.files.includes(e.file)) { bad(`${row.id}: evidence from a file that is not in this task: ${e.file}`); continue; }
      const line = text(e.file).split('\n')[e.line - 1];
      if (typeof e.quote !== 'string' || e.quote.trim().length < 10) bad(`${row.id}: quote is shorter than 10 characters (${e.file}:${e.line})`);
      else if (line === undefined || !line.includes(e.quote)) bad(`${row.id}: the quote is not on ${e.file}:${e.line}`);
    }
  }
  const fields = got.length * Object.keys(list.fields).length;
  if (unknown > fields / 3) bad(`${unknown} of ${fields} fields are UNKNOWN: more than a third. Look again in the files the task names.`);
  notes.push(`rows=${got.length}/${want.length} unknown=${unknown}`);
}

function checkSounds() {
  const script = path.join(out, 'make.mjs');
  if (!fs.existsSync(script)) return bad(`Missing file: CODEX_TASKS/results/task-${id}/make.mjs`);
  const src = fs.readFileSync(script, 'utf8');
  for (const m of src.matchAll(/(?:from|import|import\(|require\()\s*['"]([^'"]+)['"]/g)) if (!['node:fs', 'node:path', 'node:url'].includes(m[1])) bad(`make.mjs may not use "${m[1]}"`);
  if (/Math\.random|fetch\(|Date\.|readFile/.test(src)) bad('make.mjs may not use Math.random, fetch, Date or readFile');
  const again = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-sounds-'));
  try { execFileSync(process.execPath, [script, again], { stdio: 'pipe', timeout: 60000 }); } catch (e) { return bad('make.mjs failed: ' + String(e.stderr || e.message).split('\n').slice(0, 4).join(' ')); }
  const names = list.sounds.map(s => s.id + '.wav');
  for (const f of fs.readdirSync(out)) if (f !== 'make.mjs' && !names.includes(f)) bad(`Extra file: ${f}`);
  let done = 0; const seen = new Map();
  for (const s of list.sounds) {
    const f = path.join(out, s.id + '.wav');
    if (!fs.existsSync(f)) { partial ? notes.push(`Still to do: ${s.id}`) : bad(`Missing sound: ${s.id}.wav`); continue; }
    done++;
    const b = fs.readFileSync(f), twin = path.join(again, s.id + '.wav');
    if (!fs.existsSync(twin) || !b.equals(fs.readFileSync(twin))) bad(`${s.id}: running make.mjs again does not give the same file`);
    if (b.length < 48 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 16) !== 'WAVEfmt ' || b.toString('latin1', 36, 40) !== 'data') { bad(`${s.id}: not a plain 44-byte-header WAV file`); continue; }
    if (b.readUInt16LE(20) !== 1 || b.readUInt16LE(22) !== 1 || b.readUInt32LE(24) !== 48000 || b.readUInt16LE(34) !== 16) { bad(`${s.id}: must be PCM, 1 channel, 48000 Hz, 16 bit`); continue; }
    const n = b.readUInt32LE(40) / 2; if (44 + n * 2 !== b.length) { bad(`${s.id}: wrong data length in the header`); continue; }
    if (b.readUInt32LE(4) !== b.length - 8 || b.readUInt32LE(28) !== 96000 || b.readUInt16LE(32) !== 2) bad(`${s.id}: wrong sizes in the header`);
    let peak = 0, sum = 0, sq = 0; for (let i = 0; i < n; i++) { const v = b.readInt16LE(44 + i * 2) / 32768; peak = Math.max(peak, Math.abs(v)); sum += v; sq += v * v; }
    if (Math.abs(n / 48000 - s.seconds) > .005) bad(`${s.id}: is ${(n / 48000).toFixed(3)} s, must be ${s.seconds} s`);
    if (peak < .74 || peak > .8) bad(`${s.id}: loudest sample is ${peak.toFixed(3)}, must be 0.78`);
    if (Math.sqrt(sq / n) < .02) bad(`${s.id}: almost silent`);
    if (Math.abs(sum / n) > .02) bad(`${s.id}: not centred around zero`);
    for (const [where, i] of [['start', 0], ['end', n - 1]]) if (Math.abs(b.readInt16LE(44 + i * 2) / 32768) > .01) bad(`${s.id}: clicks at the ${where} (must be 0 there)`);
    const key = b.toString('base64', 44); if (seen.has(key)) bad(`${s.id}: same sound as ${seen.get(key)}`); seen.set(key, s.id);
  }
  fs.rmSync(again, { recursive: true, force: true });
  notes.push(`sounds=${done}/${list.sounds.length}`);
}

for (const n of notes) console.log(n);
for (const e of errors.slice(0, 40)) console.log('PROBLEM ' + e);
if (errors.length > 40) console.log(`...and ${errors.length - 40} more`);
console.log(errors.length ? `FAIL task-${id}: ${errors.length} problems` : `PASS task-${id}${partial ? ' (partial)' : ''}`);
process.exit(errors.length ? 1 : 0);
