/* The Fair uses earned career coins only, including in development mode. */
(() => {
  'use strict';
  const FEE = 5, PRIZE = 15, LIMIT = 90000, RULE = 'fair-maze-v1';
  const token = x => typeof x === 'string' && /^[a-z0-9-]{8,70}$/.test(x);
  const receipt = (id, kind) => 'fair-maze:' + id + ':' + kind;
  function validate(g) {
    const history = new Map();
    for (const t of g.ledger) {
      if (t.rule !== RULE && !t.id.startsWith('fair-maze:')) continue;
      const [, id, kind] = t.id.split(':'), fee = kind === 'entry', old = history.get(id);
      if (t.rule !== RULE || !token(id) || t.id !== receipt(id, kind) || !['entry','prize'].includes(kind) ||
          t.type !== (fee ? 'spend' : 'earn') || t.coins !== (fee ? -FEE : PRIZE) || t.xp !== 0 ||
          (fee ? old : old !== 'entry')) throw Error('Invalid maze receipt.');
      history.set(id, kind);
    }
    const a = g.fairMaze;
    if (a === undefined && !history.size) return;
    if (!a || a.version!==1 || !token(a.id) || !token(a.owner) || !Number.isSafeInteger(a.started) || a.started <= 0 ||
        a.ends !== a.started + LIMIT || typeof a.checkpoint !== 'boolean' ||
        !['active','won','timeout','forfeit'].includes(a.state) ||
        history.get(a.id) !== (a.state === 'won' ? 'prize' : 'entry') ||
        (a.state === 'won' && !a.checkpoint)) throw Error('Invalid maze attempt.');
  }
  function apply(g, a, p, coins, now = Date.now()) {
    if (a.profile !== p.id || !token(a.id) || !token(a.owner)) throw Error('Wrong maze profile.');
    const old = g.fairMaze, id = a.id, owner = a.owner;
    if (a.move === 'start') {
      if (old?.id === id && old.owner === owner) return {attempt:{...old}};
      const arcades=[g.fairArcade,g.fairStriker,g.fairDuck];
      if ((old?.state === 'active' || arcades.some(x=>x?.state==='active'&&x.ends>now)) && a.recover !== true)
        throw Error('A Fair game is already active.');
      if (g.ledger.some(t => t.id === receipt(id,'entry'))) throw Error('This maze ticket was already used.');
      if (coins < FEE) throw Error('Not enough coins.');
      // Leave headroom for the corresponding settlement.
      if (g.ledger.length >= 20014) throw Error('History is full. Export a backup.');
      for(const arcade of arcades)if(arcade?.state==='active')arcade.state=arcade.ends<=now?'timeout':'forfeit';
      g.ledger.push({id:receipt(id,'entry'),type:'spend',coins:-FEE,xp:0,rule:RULE});
      g.fairMaze = {version:1,id,owner,started:now,ends:now+LIMIT,state:'active',checkpoint:false};
    } else {
      if (!old || old.id !== id || (old.owner !== owner && a.move !== 'timeout')) throw Error('Wrong maze attempt.');
      if (old.state === 'active') {
        if (now >= old.ends) old.state = 'timeout';
        else if (a.move === 'forfeit') old.state = 'forfeit';
        else if (a.move === 'checkpoint') old.checkpoint = true;
        else if (a.move === 'exit' && old.checkpoint) {
          old.state = 'won';
          g.ledger.push({id:receipt(id,'prize'),type:'earn',coins:PRIZE,xp:0,rule:RULE});
        } else if (a.move !== 'timeout') throw Error('Reach the maze checkpoint first.');
      }
    }
    return {attempt:{...g.fairMaze}};
  }
  const api = {FEE,PRIZE,LIMIT,validate,apply};
  if (typeof module !== 'undefined') module.exports = api;
  else window.FairMazeDomain = api;
})();
