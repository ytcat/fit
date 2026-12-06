# Fang victory sound (2.22.30 owner report)
Candidate only. The Fang victory dispatched an indoor final bell and the old
generated rapid clap mix; a finisher could add more copies. Only a player win
in the active Fang street fight now consumes those victory sound events and
plays one excerpt of the approved Bansemer #160493 recording. Missing/muted
audio does not revert to the clicks. Other fighters are unchanged.
The original public CC0 recording was verified from Freesound. See
docs/audio/approved-sounds-integration.md for exact source and trim.
Run: node --test tests/{approved-fight-audio,referee-reconnect,offline-version-match}.test.cjs
Pending: verify real Fang event path and decoded output in phone-size browser.
Do not deploy this as part of the no-forced-map candidate; rebase after #140.
