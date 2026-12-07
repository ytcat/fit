# Chapter 1: no mandatory Map/Next in the night gym sequence

On 2.22.30, finishing Bruno's carton delivery opened Old Town and a separate
Next / Back to map overlay. After successful first completion, the candidate
shows the wage in place, plays the existing night film, and starts Shadowboxing
without a separate confirmation. Passing Shadowboxing opens the old bag in the
same gym. Passing the bag plays its breaking film and Bruno's dialogue before the
normal city walk, without a map detour. Failures retain a retry; the save/award
transactions, stage order and user-opened map are preserved. Standard Adventure
Continue also recognizes an old save waiting in this gym sequence.

Automatic Chapter 1 fallbacks for finished films, Otto, drills and the Docks use the saved city route instead of the map. Chapter 2+ legacy UI, explicit Map, and real retry prompts are out of scope.
Tests: story flow, delivery save/wage and overnight/unit checks passed locally;
the native 24-carton and night training QA are being run on the candidate.
