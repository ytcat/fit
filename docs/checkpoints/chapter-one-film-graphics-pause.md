# Chapter One film handling during transient WebGL loss

Local checkpoint from 2.22.1. A disposable Bruno gym film with native
WebGL loss/restore injected twice kept advancing its timeline by roughly
0.73 s per 0.725 s outage while nothing could be drawn. The event loop
remained alive; this does not identify why real iPhone Safari froze.

The scoped candidate pauses the film and its active story inputs, keeps
the current stage, and puts a localized status in the subtitle bar.
On the native restore event the film regenerates its active lighting at
the same quality and resumes its existing timeline. It does not reset
a profile, alter transaction data, add a second WebGL context or
automatically reload the page.

`node qa/perf/film-context-native.cjs en` (also he and ru) follows the
real context events while suppressing expensive draw/uploads, verifies
an active shot and a held dialogue, verifies tap after recovery and the
normal one-time Skip callback. All three passed locally. A separate
phone-sized full-render Chromium WebGL test inspected frames before,
during, and after; the Hebrew status fits the existing bar and the
high-quality lit scene returns. Neither test is a claim of physical
Safari recovery or a solution for every type of in-film stall.

## Heavy bag carry regression at cold startup

The release gate reproduced a real right-paw clipping at 2.10 s when
the worker had only the larger relaxed paw ready. With the intended
open paw ready, the same sampled pose passed. Prioritize the intended
open shape without blocking startup, and tune only early right grasp
clearance to accept either silhouette. Keep every existing signed
clearance and near-contact threshold. Hosted QA runs both the real
open paw and the controls with a deliberately delayed worker job;
it is not a physical Safari measurement.
