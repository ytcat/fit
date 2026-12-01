/* Offline, earned-coins-only accounting for skill games. Not a network or money API. */
(function(root,factory){
  const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FairArcadeDomain=api;
})(typeof window==='undefined'?globalThis:window,function(){
  'use strict';
  const FEE=5,LIMIT=300000,RULE='fair-arcade-v1',STRIKER_RULE='fair-striker-v1',DUCK_RULE='fair-duck-v1';
  const striker=id=>id==='high-striker', duck=id=>id==='duck-targets', ruleFor=id=>duck(id)?DUCK_RULE:striker(id)?STRIKER_RULE:RULE, prop=id=>duck(id)?'fairDuck':striker(id)?'fairStriker':'fairArcade';
  const attemptKeys=['fairArcade','fairStriker','fairDuck'];
  const games=Object.freeze({'boxing-machine':Object.freeze({max:1500,target:1050,tries:3,prize:15}),
    'basket-toss':Object.freeze({max:3,target:3,tries:5,prize:15}), 'high-striker':Object.freeze({max:1500,target:1000,tries:3,prize:15}), 'duck-targets':Object.freeze({max:10,target:7,tries:10,prize:15})});
  const token=x=>typeof x==='string'&&/^[a-z0-9-]{8,70}$/.test(x);
  const known=id=>Object.hasOwn(games,id);
  const prize=(gameId,score)=>gameId==='boxing-machine'?5+Math.floor(10*(score-1050)/450):gameId==='high-striker'?10+Math.floor(5*(score-1000)/500):games[gameId].prize;
  const receipt=(id,kind,game)=> (duck(game)?'fair-duck:':striker(game)?'fair-striker:':'fair-arcade:')+id+':'+kind;
  const int=(n,l,h)=>Number.isSafeInteger(n)&&n>=l&&n<=h;
  const fields=(x,keys)=>x&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
  function validate(g){
    const rows=new Map();
    for(const t of g.ledger){
      if(t.rule!==RULE&&t.rule!==STRIKER_RULE&&t.rule!==DUCK_RULE&&!/^fair-(arcade|striker|duck):/.test(t.id))continue;
      const [,id,move]=t.id.split(':'),existing=rows.get(id),kind=t.gameId;
      if(!token(id)||!known(kind)||t.rule!==ruleFor(kind)||t.id!==receipt(id,move,kind)||t.xp!==0||!['fee','prize'].includes(move))throw Error('Invalid arcade receipt.');
      if(move==='fee'){
        if(existing||t.type!=='spend'||t.coins!==-FEE||!fields(t,['id','type','coins','xp','rule','gameId']))throw Error('Invalid arcade fee.');
        rows.set(id,{kind,settled:false});
      }else{
        const game=games[kind];
        if(!existing||existing.kind!==kind||existing.settled||t.type!=='earn'||t.coins!==prize(kind,t.score)||
          !int(t.score,game.target,game.max)||!fields(t,['id','type','coins','xp','rule','gameId','score']))throw Error('Invalid arcade prize.');
        existing.settled=true;
      }
    }
    for(const key of attemptKeys){
      const a=g[key], has=Array.from(rows.values()).some(r=>prop(r.kind)===key);
      if(!a&&!has)continue;
      if(!a||a.version!==1||!token(a.id)||!token(a.owner)||!known(a.gameId)||prop(a.gameId)!==key||
        !int(a.started,1,Number.MAX_SAFE_INTEGER-LIMIT)||a.ends!==a.started+LIMIT||
        !['active','won','lost','forfeit','timeout'].includes(a.state)||
        rows.get(a.id)?.kind!==a.gameId||rows.get(a.id)?.settled!==(a.state==='won'))throw Error('Invalid arcade attempt.');
      const expected=a.state==='won'||a.state==='lost',rule=games[a.gameId];
      if(expected?(!int(a.score,0,rule.max)||(a.score>=rule.target)!==(a.state==='won')):a.score!==null)throw Error('Invalid arcade result.');
    }
  }
  function apply(g,a,p,coins,now=Date.now()){
    if(!a||!p||a.profile!==p.id||!token(a.id)||!token(a.owner)||!known(a.gameId)||!int(now,1,Number.MAX_SAFE_INTEGER-LIMIT))throw Error('Wrong arcade profile or ticket.');
    const {id,owner,gameId}=a,rule=games[gameId], key=prop(gameId),old=g[key], siblings=attemptKeys.filter(k=>k!==key).map(k=>g[k]);
    if(a.move==='start'){
      if(old?.id===id&&old.owner===owner&&old.gameId===gameId)return {attempt:{...old}};
      if(g.ledger.some(t=>Object.keys(games).some(kind=>t.id===receipt(id,'fee',kind))))throw Error('This ticket was already used.');
      const maze=g.fairMaze, offlineOwner=a.recover===true;
      if(!offlineOwner&&[old,maze,...siblings].some(x=>x?.state==='active'&&x.ends>now))throw Error('Another game is in progress.');
      if(coins<FEE)throw Error('Not enough earned coins.');
      if(g.ledger.length>=20014)throw Error('History full. Export a backup.');
      for(const x of [maze,...siblings])if(x?.state==='active')x.state=x.ends<=now?'timeout':'forfeit';
      g.ledger.push({id:receipt(id,'fee',gameId),type:'spend',coins:-FEE,xp:0,rule:ruleFor(gameId),gameId});
      g[key]={version:1,id,owner,gameId,started:now,ends:now+LIMIT,state:'active',score:null};
    }else{
      if(!old||old.id!==id||old.owner!==owner||old.gameId!==gameId)throw Error('Wrong arcade attempt.');
      if(old.state==='active'){
        if(now>=old.ends)old.state='timeout';
        else if(a.move==='forfeit')old.state='forfeit';
        else if(a.move==='finish'){
          const min=gameId==='basket-toss'&&a.score>=rule.target?3:rule.tries;
          if(!int(a.score,0,rule.max)||!int(a.tries,min,rule.tries)||a.score>a.tries&&gameId==='basket-toss')throw Error('Invalid completed round.');
          old.score=a.score;old.state=a.score>=rule.target?'won':'lost';
          if(old.state==='won')g.ledger.push({id:receipt(id,'prize',gameId),type:'earn',coins:prize(gameId,a.score),xp:0,rule:ruleFor(gameId),gameId,score:a.score});
        }else throw Error('Unknown arcade action.');
      }
    }
    return {attempt:{...g[key]}};
  }
  return {FEE,LIMIT,RULE,games,prize,validate,apply};
});
