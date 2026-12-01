/* One art and motion clock for boot and city loading. The original approved
   48-frame Blender atlas does not require WebGL, canvas, or a loaded game. */
(() => {
  'use strict';
  const atlasURL='./assets/brand/town-loader-scarlet-hook.webp?v=20261201ScarletTurn2';
  const surfaces=new Map(), reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let ready=false, timer=null, pose=0, interval=165, target=165;
  const create=(cls,parent)=>{
    const node=document.createElement('span');
    node.className=cls;parent.append(node);return node;
  };
  function draw(view){
    view.render.dataset.pose=String(pose);
    view.row.style.transform=`translateY(-${Math.floor(pose/8)*100}%)`;
    view.column.style.transform=`translateX(-${pose%8*100}%)`;
  }
  function active(){
    for(const [element,view] of surfaces)if(view.enabled&&element.isConnected)return true;
    return false;
  }
  function schedule(){
    if(timer!==null||!ready||document.hidden||reduced?.matches||!active())return;
    timer=setTimeout(()=>{
      timer=null;
      if(document.hidden||reduced?.matches||!active())return;
      pose=(pose+1)%48;
      if(pose%8===0)target=150+40*Math.random();
      interval+=(target-interval)*.17;
      for(const [node,view] of surfaces)if(node.isConnected&&view.enabled)draw(view);
      schedule();
    },interval);
  }
  function sync(){
    if(!active()||document.hidden||reduced?.matches){
      clearTimeout(timer);timer=null;
      if(reduced?.matches){pose=0;for(const view of surfaces.values())draw(view);}
    }
    schedule();
  }
  function bindAtlas(view){
    const img=atlas.cloneNode(false);
    view.column.append(img);view.art.dataset.atlas='ready';draw(view);
  }
  function mount(parent){
    const art=create('gotr-loading-art',parent);
    art.setAttribute('aria-hidden','true');
    const render=create('gotr-loading-render',art);
    render.dataset.pose='0';
    const row=create('gotr-loading-row',render),column=create('gotr-loading-column',row);
    const view={art,render,row,column,enabled:false};
    surfaces.set(art,view);
    if(ready)bindAtlas(view);
    return {
      setActive(value){
        value=!!value;if(view.enabled===value)return;
        view.enabled=value;
        if(value){draw(view);queueMicrotask(sync);}else sync();
      },
      dispose(){surfaces.delete(art);art.remove();sync();}
    };
  }
  const atlas=new Image();
  atlas.alt='';atlas.draggable=false;atlas.decoding='async';
  atlas.onload=async()=>{
    try{await atlas.decode?.();}catch{return;}
    ready=true;
    for(const view of surfaces.values())bindAtlas(view);
    sync();
  };
  atlas.src=atlasURL;
  document.addEventListener('visibilitychange',sync);reduced?.addEventListener?.('change',sync);

  // The cover is inserted while parsing the head, before the vendor bundle.
  // A child of html is intentional: the body may not exist yet, and is hidden
  // until the shell chooses its first mode. Only this noninteractive cover is
  // outside it, and done() immediately removes the node.
  const title=()=>window.uiSay?.('Loading…','טוען…','Загрузка…')||'Loading…';
  function boot(){
    const doc=document.documentElement;if(!doc.hasAttribute('data-boot'))return;
    const cover=document.createElement('div');cover.id='gotr-boot-cover';
    const card=document.createElement('div');card.className='gotr-loading-card';
    const art=mount(card);
    const title=document.createElement('p');title.className='gotr-loading-title';title.dir='auto';title.setAttribute('role','status');title.textContent=doc.dataset.bootText;card.append(title);
    const meter=document.createElement('div');meter.className='gotr-loading-meter';meter.dataset.wait='indeterminate';meter.setAttribute('aria-hidden','true');
    const bar=document.createElement('progress');bar.className='gotr-loading-progress';meter.append(bar);card.append(meter);
    cover.append(card);doc.append(cover);doc.setAttribute('data-boot-visual','');art.setActive(true);
    window.gotrBoot?.onDone?.(()=>{art.dispose();cover.remove();doc.removeAttribute('data-boot-visual');});
  }
  window.GOTRLoadingGloves={mount,title};boot();
})();
