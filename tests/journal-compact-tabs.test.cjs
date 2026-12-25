'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {test}=require('node:test');
const css=fs.readFileSync(path.join(__dirname,'../journal-book.css'),'utf8');
test('scrollable Index, Notes and empty pages clear the fixed-height journal tab row',()=>{
 assert.match(css,/\.cm-book-sections\{[^}]*top:16%/);
 assert.match(css,/\.cm-book-controls\{[^}]*margin:9px 0 0/);
 assert.match(css,/\.cm-book-controls,\.cm-book-contents\) button\{[^}]*min-height:44px/);
 assert.match(css,/\.cm-panel:is\(\[data-cm-view=index\],\[data-cm-view=theory\],\[data-cm-view=empty\]\) \.cm-book-page\{top:max\(26%,calc\(16% \+ 56px\)\)\}/);
});
