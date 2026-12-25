/* Walk and story scenery only. Artwork is language-free; the print captions
 * are painted once per set with the game's active locale. */
((root)=>{
  'use strict';
  const ART='./assets/adventure/kai-roo-campaign.webp?v=20261201Kai1', W=512,H=384;
  const names=['exhibit','drink','training','gloves'];
  const colors=['#46182b','#142950','#182c35','#4c281e'];
  const copy={
    en:[
      ['THE CROWN COLLECTION','All my belts. One tent.','KAI “THE CROWN” ROO · MIDNIGHT FAIR'],
      ['CROWN FIZZ','The only thing that hits like me.','OFFICIALLY ENDORSED BY KAI ROO'],
      ['TRAIN LIKE KAI','You won’t be me. But you can try.','KAI “THE CROWN” ROO'],
      ['THE CROWN EDITION','I signed them. You’re welcome.','KAI ROO × OTTO BOXING SHOP']
    ],
    he:[
      ['תערוכת הכתר','כל החגורות שלי. אוהל אחד.','קאי ״הכתר״ רוּ · יריד חצות'],
      ['קראון פיז','הדבר היחיד שנותן מכה כמוני.','עם החותמת של קאי רוּ'],
      ['תתאמנו כמו קאי','כמוני לא תהיו. אבל אפשר לנסות.','קאי ״הכתר״ רוּ'],
      ['מהדורת הכתר','חתמתי עליהן. אין בעד מה.','קאי רוּ × חנות האגרוף של אוטו']
    ],
    ru:[
      ['КОЛЛЕКЦИЯ «КОРОНА»','Все мои пояса. В одном шатре.','КАЙ «КОРОНА» РУ · НОЧНАЯ ЯРМАРКА'],
      ['КРАУН ФИЗ','Только он бьёт так же, как я.','ОДОБРЕНО КАЕМ РУ'],
      ['ТРЕНИРУЙСЯ КАК КАЙ','Мной не станешь. Но попробуй.','КАЙ «КОРОНА» РУ'],
      ['СЕРИЯ «КОРОНА»','Я их подписал. Не благодарите.','КАЙ РУ × МАГАЗИН ОТТО']
    ]
  };
  function source(){
    if(typeof Image!=='function')return null;
    if(!source.pending)source.pending=new Promise(resolve=>{
      const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=ART;
    });
    return source.pending;
  }
  function uv(kind){
    const i=names.indexOf(kind),u=(i%2)*.5,v=i<2?.5:0,e=.002;
    return [u+e,v+e,u+.5-e,v+e,u+.5-e,v+.5-e,u+e,v+.5-e];
  }
  function material(T,lang,dim=false){
    const c=document.createElement('canvas');
    // Power-of-two dimensions keep mipmaps on lower-tier WebGL devices.
    c.width=1024;c.height=512;
    const p=c.getContext('2d'),t=new T.CanvasTexture(c);
    p.scale(1,256/H);
    t.encoding=T.sRGBEncoding;t.anisotropy=4;
    t.repaints=true; // the photographs are painted in when they arrive (GpuOnly)
    let dead=false;t.addEventListener('dispose',()=>{dead=true;});
    const fit=(s,y,size,color,weight)=>{p.font=weight+' '+size+'px system-ui,sans-serif';p.fillStyle=color;p.fillText(s,W/2,y,W-44);};
    const draw=image=>{
      for(let i=0;i<4;i++){
        p.save();p.translate(i%2*W,(i>>1)*H);
        p.fillStyle=colors[i];p.fillRect(0,0,W,H);
        if(image){
          const wi=image.width/2,he=image.height/2;
          p.drawImage(image,(i%2)*wi+2,(i>>1)*he+1,wi-4,he-2,7,7,W-14,263);
        }
        p.fillStyle='#edc682';p.fillRect(7,270,W-14,2);
        const [headline,line,by]=(copy[lang]||copy.en)[i];
        p.direction=lang==='he'?'rtl':'ltr';p.textBaseline='middle';p.textAlign='center';
        fit(headline,298,34,'#fff6df',900);
        fit(line,334,26,'#fff1df',700);
        fit(by,361,14,'#edc682',800);
        p.strokeStyle='#edc682';p.lineWidth=2;p.strokeRect(7,7,W-14,H-14);
        p.restore();
      }
      t.needsUpdate=true;
    };
    draw(null);source()?.then(image=>{if(!dead&&image)draw(image);t.repaints=false;if(!dead&&root.GpuOnly?.small())root.GpuOnly.picture(t,()=>{c.width=1024;c.height=512;p.scale(1,256/H);draw(image);return c;});});
    return new T.MeshBasicMaterial({map:t,color:dim?0xd4cbd0:0xffffff,toneMapped:false});
  }
  function mount(c,kind,x,y,z,w,h,ry=0,lang=c.opts.lang){
    if(c.opts.championCampaign===false||typeof Image!=='function')return null;
    const T=root.THREE,geo=new T.PlaneGeometry(w,h);
    const a=uv(kind);geo.attributes.uv.set([a[6],a[7],a[4],a[5],a[0],a[1],a[2],a[3]]);
    const mat=material(T,lang,!!c.opts.evening),m=c.add(new T.Mesh(geo,mat),false,false);
    c.disposables.push(mat.map);
    m.name='Kai campaign: '+kind;m.position.set(x,y,z);m.rotation.y=ry;m.userData.fwSolid=false;
    return m;
  }
  root.KaiCampaign={copy,uv,material,mount};
})(typeof window==='undefined'?globalThis:window);
