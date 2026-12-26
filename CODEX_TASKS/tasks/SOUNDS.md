# How to make the sounds (for tasks 03 and 07)

One script, `make.mjs`, computes every sound from numbers. No recordings, no downloads, no libraries.

**The script**
- Uses only `node:fs`, `node:path` and `node:url`. It must not contain `Math.random`, `Date`, `fetch` or `readFile`.
- `node make.mjs` writes the WAV files next to itself. `node make.mjs SOME_FOLDER` writes them into that folder.
- Running it twice gives exactly the same files. For noise use this generator, started anew for each sound with seed 1:
  ```js
  const noiseFrom = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; };
  ```

**The files**
- WAV, PCM 16 bit, 1 channel, 48000 Hz, plain 44-byte header, exactly the length in the table.
- After computing a sound: subtract its average, then fade the first 2 ms in from 0 and the last 10 ms out to 0,
  then scale it so that its loudest sample is 0.78.

**Words in the table**
- *sine / triangle / saw*: the wave shape. Follow pitch changes by adding up the phase sample by sample, so nothing clicks.
- *A→B Hz*: the pitch slides evenly from A to B over the given time (over the whole sound if no time is given).
- *fades over T*: volume × `exp(-t / T)`.
- *noise, low-pass F* and *noise, high-pass F*: noise through a one-pole filter at F Hz.
- *wobble R Hz by D*: pitch × `(1 + D * sin(2π R t))`.
- `+` means add the layers together, each at the volume given in brackets.
