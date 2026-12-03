'use strict';

// Only consecutive samples from the same visible, active authored sequence can
// establish a clock plateau. No timer sample can see through a blocked thread.
function clockSummary(audit) {
  const films = {};
  let previous, plateau = 0;
  for (const row of audit.rows) {
    if (!row.film) { previous = null; plateau = 0; continue; }
    const f = films[row.film] ||= { samples:0, states:{}, maxFrameGapMs:0, maxSampleGapMs:0,
      stationaryMs:0, holds:[], firstMs:row.ms, lastMs:row.ms, peakFilmSeconds:audit.peaks[row.film] };
    f.samples++; f.lastMs=row.ms;
    f.states[row.state]=(f.states[row.state]||0)+1;
    if (row.waiting && !f.holds.includes(row.line)) f.holds.push(row.line);
    if (previous?.film===row.film) {
      const elapsed=row.ms-previous.ms;
      f.maxSampleGapMs=Math.max(f.maxSampleGapMs,elapsed);
      f.maxFrameGapMs=Math.max(f.maxFrameGapMs,row.gapMs);
      if (row.t===previous.t && row.phase==='play' && previous.phase==='play' &&
          !row.waiting && !previous.waiting && !row.hidden && !previous.hidden && !row.lost && !previous.lost) {
        plateau+=elapsed; f.stationaryMs=Math.max(f.stationaryMs,plateau);
      } else plateau=0;
    } else plateau=0;
    previous=row;
  }
  return films;
}
module.exports = { clockSummary };
