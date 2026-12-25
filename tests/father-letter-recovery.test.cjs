'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readState,arrivalStoryClue,marketStoryClue,mergeState,notebookPages}=require('../adventure/free-walk/city-mystery.js');
test('committed arrival recovers a missing journal write, never reveals a clue before arrival',()=>{
 const empty=readState(null);
 assert.equal(arrivalStoryClue(empty,()=>false),empty);
 assert.equal(arrivalStoryClue(empty,id=>id==='market_robber'),empty);
 const recovered=arrivalStoryClue(empty,id=>id==='dream_arrival');
 assert.deepEqual(recovered,{...empty,found:['father_letter']});
 assert.equal(arrivalStoryClue(recovered,()=>true),recovered);
 assert.deepEqual(mergeState(recovered,empty),recovered);
});
test('recovering the first letter preserves existing pages, pins, notes and newest clue order',()=>{
 const stored=readState('{"found":["medal","display"],"pins":["display"],"deduced":[],"theory":"Do not lose this."}');
 const recovered=arrivalStoryClue(stored,id=>id==='dream_arrival');
 assert.deepEqual(mergeState(recovered,stored),{...stored,found:['father_letter','medal','display']});
 assert.equal(notebookPages(mergeState(recovered,stored)).id,'display');
 const both=marketStoryClue(arrivalStoryClue(readState(null),()=>true),()=>true);
 assert.deepEqual(both.found,['father_letter','medal']);
 assert.equal(notebookPages(both).id,'medal');
});
