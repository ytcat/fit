/* Town folk: the people of the walk town, seen from whoever places and moves them. What they look like, near and far, is street-people.js.
 *   await TownFolk.load() -> true | false                   every kind's bones, moves and light body, once a walk
 *   const m = TownFolk.person(look, { role })               a Group; look: a number, picks the role (TownFolk.LOOKS), or give the role
 *   TownFolk.pose(m, state, phase, dt)                      state: walk stand talk listen wave read lean sit sip ; phase: strides for walk (metres walked / TownFolk.stride(m)), seconds for the rest
 *   TownFolk.look(m, x, z | null)                           turns the head to a place in the world, as far as a neck goes
 *   TownFolk.near(dt, p, camera, { ground, dark })          every frame, after all of them were posed
 *   TownFolk.hold(m, true)                                  he holds a string; TownFolk.hand(m, out): that hand, from where he stands
 *   TownFolk.path(m, [[x, z]...])                           where he will walk: who he is depends on whom he meets
 * Metres, y up, faces +z. */
(() => {
  'use strict';
  const T = window.THREE; if (!T) return; const people = new Set(), clamp = (x, a, b) => x < a ? a : x > b ? b : x, SP = () => window.StreetPeople; let count = 0;
  const LOOKS = ['flower', 'porter', 'runner', 'old', 'paper', 'kid', 'baker', 'paper', 'runner', 'flower', 'runner', 'porter', 'old', 'runner'];
  function person(look = 0, { role } = {}) {
    if (!SP()?.ready) return null; const no = count++, x = Math.sin((no + 1) * 12.9898 + 78.233) * 43758.5453, m = new T.Group(), id = role || LOOKS[((look % LOOKS.length) + LOOKS.length) % LOOKS.length]; m.name = 'town folk ' + id;
    m.userData.townFolk = { no, id, size: .96 + .08 * (x - Math.floor(x)), want: 0, state: 'stand', ph: 0, kindId: null, coat: no, cast: null, card: 0 }; people.add(m); m.userData.dispose = () => { people.delete(m); m.userData.townFolk.cast?.give(); }; return m;
  }
  function pose(m, kind, ph, dt = 1 / 60) { const f = m.userData.townFolk; if (!f) return; f.state = kind; f.ph = ph; f.cast?.drive(kind, ph, dt, f); }
  function look(m, x, z) { const f = m.userData.townFolk; if (!f) return; if (x === null || x === undefined) { f.want = 0; return; } const a = Math.atan2(x - m.position.x, z - m.position.z) - m.rotation.y, d = Math.atan2(Math.sin(a), Math.cos(a)); f.want = Math.abs(d) < 1.9 ? clamp(d, -1.15, 1.15) : 0; }
  /** Metres one full stride (two steps) of this person covers. */
  const stride = m => SP().metres(m.userData.townFolk), hold = (m, on) => { m.userData.townFolk.holds = !!on; }, path = (m, pts) => { m.userData.townFolk.path = pts; };
  function hand(m, out) { const f = m.userData.townFolk; if (f.cast?.posed) return f.cast.hand(out); const h = SP().size(f), a = m.rotation.y, c = Math.cos(a), s = Math.sin(a); return out.set(-.17 * h * c + .22 * h * s, .62 * h, .17 * h * s + .22 * h * c); }
  window.TownFolk = { load: () => SP() ? SP().load() : Promise.resolve(false), person, pose, look, stride, hold, path, hand, people, LOOKS, near: (dt, p, camera, o) => SP()?.near(people, dt, p, camera, o), get ready() { return !!SP()?.ready; } };
})();
