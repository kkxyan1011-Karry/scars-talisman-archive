(() => {
  const page=document.querySelector('.collective-page');
  const gallery=page.querySelector('.collective-works');
  const detail=document.querySelector('.collective-detail');
  const close=detail.querySelector('button');
  const canvas=detail.querySelector('canvas');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const {shapes,materials,colors,decorations,outline,contour,paintTalisman,area,constrainOutline}=ClayArt;
  const presetKey='scars.collective.presets.v2';
  const workKey='scars.collective.works.v1';

  // The scatter follows the spacing and overlap of the supplied composition.
  const slots=[
    [36.4,56.5,32,'press',true], [65,36.5,31,'sway',true], [43.8,78,18,'sway',true],
    [34.2,17,6.4,'sway'], [32,38,6.4,'press'], [19.5,41.5,8.6,'sway'],
    [10.9,47,6.1,'press'], [16,27.5,5.8,'press'], [23,27,5.2,'sway'],
    [11,87,7.4,'sway'], [22.5,71.5,7.3,'press'], [25,82.5,7.5,'sway'],
    [82,37.7,7.5,'press'], [88.4,51.5,9.2,'sway'], [82,75.3,8.5,'press'],
    [91,91.3,5.9,'press'],
    [7,61,5.1,'sway'], [13.6,69,6.6,'press'], [17.6,55.7,5.2,'sway'],
    [22.5,16.4,6.1,'press'], [13.2,17.8,4.5,'sway'], [55.8,14.5,6.8,'press',true],
    [77,19,7.0,'sway'], [85.1,22,5.7,'press'], [92.1,29.1,6.5,'sway'],
    [91,70,5.8,'press'], [85.2,86,6.4,'sway'], [69,93.6,8.0,'press'],
    [53,92,9.1,'sway'], [34.4,93,6.9,'press'],
  ];
  const userSlot=[72.7,77.6,13,'sway'];
  let previousUsers;
  let inspected;
  let movement;
  let closing=false;


  function read(key) {
    try {return JSON.parse(localStorage.getItem(key));} catch {return null;}
  }
  function save(key,value) {
    try {localStorage.setItem(key,JSON.stringify(value));} catch {}
  }

  function generate() {
    // A deterministic seed also keeps the composition steady when storage is unavailable.
    let seed=0x128474;
    const random=()=>{
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    };
    function shuffle(list) {
      const result=[...list];
      for(let i=result.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [result[i],result[j]]=[result[j],result[i]];
      }
      return result;
    }
    const hues=shuffle(colors.map((_,i)=>i));
    const types=shuffle([...shapes,'Star']);
    const textures=shuffle(materials);
    const marker=document.createElement('canvas').getContext('2d');
    return slots.map(([x,y,width,motion,behind],i)=>{
      const shape=types[i%types.length];
      const base=outline(shape);
      const strength=i%6===0?.12:.36+random()*.64;
      const anchors=Array.from({length:3},()=>({
        index:Math.floor(random()*base.length), span:11+random()*16,
        x:(random()-.5)*85*strength,y:(random()-.5)*85*strength,
      }));
      const stretchX=1+(random()-.5)*.45*strength,stretchY=1+(random()-.5)*.46*strength;
      const skew=(random()-.5)*.24*strength;
      const target=base.map((point,j)=>{
        const displacement=anchors.reduce((delta,anchor)=>{
          const d=Math.abs(anchor.index-j),t=Math.min(1,Math.min(d,base.length-d)/anchor.span);
          const weight=(1-t*t)**3;
          return {x:delta.x+anchor.x*weight,y:delta.y+anchor.y*weight};
        },{x:0,y:0});
        return {x:point.x*stretchX+point.y*skew+displacement.x,y:point.y*stretchY+displacement.y};
      });
      const points=constrainOutline(base,base,target,area(base));
      const path=contour(points);
      const pieces=[];
      const count=i%5===0 ? 0 : Math.floor(random()*4);
      for(let n=0;n<count;n++){
        for(let attempt=0;attempt<40;attempt++){
          const px=(random()-.5)*144,py=(random()-.5)*143;
          if (![[-12,0],[12,0],[0,-12],[0,12]].every(([dx,dy])=>marker.isPointInPath(path,px+dx,py+dy))) continue;
          if (pieces.some(piece=>Math.hypot(piece.x-px,piece.y-py)<34)) continue;
          pieces.push({kind:decorations[Math.floor(random()*decorations.length)],x:px,y:py,size:.53+random()*.34,angle:Math.round((random()-.5)*65)});
          break;
        }
      }
      return {
        id:'preset-'+(i+1),model:{
          shape,points,material:textures[i%textures.length],color:hues[i%hues.length],
          size:behind?126:103+Math.round(random()*24),angle:Math.round((random()-.5)*34),flip:1,pieces,
          surface:{
            grainAngle:(random()-.5)*2.4, edge:1.5+random()*2,
            veins:Array.from({length:8},(_,k)=>[-204+k*54+(random()-.5)*35,(random()-.5)*245,12+random()*49,k%3!==0]),
            impressions:Array.from({length:i%3===0?2:0},()=>[(random()-.5)*140,(random()-.5)*142,5+random()*7,random()*6.28]),
          },
        },
        slot:[x+(random()-.5)*1.1,y+(random()-.5)*1.1,width,motion,Boolean(behind)],
      };
    });
  }

  let presets;
  let library=read(workKey) ?? {latest:null,works:{}};
  function registerFinished() {
    const work=ClayStudio.collectiveWork();
    if (!work) return;
    const old=library.works[work.id];
    if (library.latest===work.id && old && JSON.stringify(old.model)===JSON.stringify(work.model)) return;
    library.works[work.id]={id:work.id,model:structuredClone(work.model),slot:old?.slot ?? userSlot};
    library.latest=work.id;
    save(workKey,library);
  }
  document.addEventListener('clay:finished',registerFinished);

  function feedback(button,art,motion) {
    let animation;
    const frames=motion==='sway' ?
      [{transform:'none'},{transform:'rotate(3deg)',offset:.25},{transform:'rotate(-2deg)',offset:.55},{transform:'rotate(.6deg)',offset:.8},{transform:'none'}] :
      [{transform:'none'},{transform:'scale(1.065,.935)',offset:.29},{transform:'scale(.989,1.014)',offset:.65},{transform:'none'}];
    button.addEventListener('pointerenter',event=>{
      if (reduced.matches || event.pointerType==='touch' || inspected) return;
      const start=getComputedStyle(art).transform;
      animation?.cancel();
      animation=art.animate([{transform:start},...frames.slice(1)],{duration:motion==='sway'?780:640,easing:'ease-out',id:'collective-touch'});
    });
    button.addEventListener('pointerleave',()=>{
      if (!animation || animation.playState==='finished') return;
      const start=getComputedStyle(art).transform;
      animation.cancel();
      if (start!=='none' && !reduced.matches) {
        animation=art.animate([{transform:start},{transform:'none'}],{duration:200,easing:'ease-out',id:'collective-return'});
      }
    });
  }

  function mount(work,index,user=false,override) {
    const [x,y,width,motion,behind]=override ?? work.slot;
    const button=document.createElement('button');
    button.type='button';
    button.className='collective-item'+(behind?' is-behind':'')+(user?' is-user':'');
    button.dataset.workId=work.id;
    button.dataset.motion=motion;
    button.setAttribute('aria-label',user?'View your talisman':'View preset talisman '+(index+1));
    button.setAttribute('aria-haspopup','dialog');
    button.style.setProperty('--work-x',x+'%');
    button.style.setProperty('--work-y',y+'%');
    button.style.setProperty('--work-width',width+'%');
    button.style.setProperty('--work-delay',(150+(index%8)*28)+'ms');
    const art=document.createElement('canvas');
    art.width=art.height=behind?660:440;
    art.setAttribute('aria-hidden','true');
    paintTalisman(art,work.model);
    button.append(art);
    gallery.append(button);
    button.addEventListener('click',()=>open(button,work.model));
    feedback(button,art,motion);
    return button;
  }

  function enter() {
    presets ??= read(presetKey);
    if (!presets) {
      presets = generate();
      save(presetKey,presets);
    }
    registerFinished();
    const ids=Object.keys(library.works);
    const previous=ids.filter(id=>id!==library.latest).reverse().slice(0,3);
    const layoutKey=JSON.stringify([library.latest,previous,library.works[library.latest]?.model]);
    if(layoutKey===previousUsers) return;
    previousUsers=layoutKey;
    gallery.replaceChildren();

    const substitutions=[7,11,15];
    for (const [index,work] of presets.entries()) {
      const replacement=previous[substitutions.indexOf(index)];
      if (replacement) {
        const earlier=mount(library.works[replacement],index,true,work.slot);
        earlier.setAttribute('aria-label','View your earlier talisman');
      } else mount(work,index);
    }
    if (library.latest && library.works[library.latest]) mount(library.works[library.latest],presets.length,true,userSlot);
  }

  function transformFrom(button) {
    const origin=button.getBoundingClientRect(), target=canvas.getBoundingClientRect();
    return 'translate('+(origin.x+origin.width/2-target.x-target.width/2)+'px,'+
      (origin.y+origin.height/2-target.y-target.height/2)+'px) scale('+(origin.width/target.width)+')';
  }

  function open(button,model) {
    if(inspected) return;
    inspected=button;
    paintTalisman(canvas,model);
    detail.hidden=false;
    void detail.offsetWidth;
    detail.classList.add('is-open');
    button.classList.add('is-inspected');
    page.inert=true;
    close.focus({preventScroll:true});
    if(!reduced.matches) movement=canvas.animate([{transform:transformFrom(button)},{transform:'none'}],
      {duration:430,easing:'cubic-bezier(.2,.74,.28,1)'});
  }

  function finishClose(restoreFocus) {
    const source=inspected;
    movement?.cancel();
    movement=undefined;
    detail.hidden=true;
    detail.classList.remove('is-open');
    source?.classList.remove('is-inspected');
    page.inert=false;
    inspected=undefined;
    closing=false;
    if(restoreFocus) source?.focus({preventScroll:true});
  }

  async function closeDetail() {
    if(!inspected || closing) return;
    closing=true;
    const source=inspected;
    const from=getComputedStyle(canvas).transform;
    movement?.cancel();
    detail.classList.remove('is-open');
    if(!reduced.matches){
      movement=canvas.animate([{transform:from},{transform:transformFrom(source)}],
        {duration:360,easing:'cubic-bezier(.25,.65,.3,1)',fill:'forwards'});
      await movement.finished.catch(()=>{});
    }
    if(inspected===source) finishClose(true);
  }

  close.addEventListener('click',closeDetail);
  detail.addEventListener('click',event=>{if(event.target===detail) void closeDetail();});
  detail.addEventListener('wheel',event=>event.preventDefault(),{passive:false});
  detail.addEventListener('touchmove',event=>event.preventDefault(),{passive:false});
  detail.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();void closeDetail();}
    if(event.key==='Tab'){event.preventDefault();close.focus();}
  });
  page.addEventListener('site:warm', () => {
    if ('requestIdleCallback' in window) requestIdleCallback(enter, {timeout: 750});
    else setTimeout(enter, 0);
  }, {once: true});
  page.addEventListener('site:enter',enter);
  page.addEventListener('site:leave',()=>{
    if(inspected) finishClose(false);
    for(const art of gallery.querySelectorAll('canvas')){
      for(const animation of art.getAnimations()) animation.cancel();
    }
  });
  if(!page.hidden && page.hasAttribute('data-page-active')) enter();
})();
