(() => {
  const preserve = document.getElementById('preserve-talisman');
  const cherish = document.getElementById('my-talisman');
  const content = preserve.querySelector('.preservation-content');
  const envelope = preserve.querySelector('.memory-envelope');
  const front = envelope.querySelector('.memory-envelope-front');
  const letter = envelope.querySelector('.memory-letter');
  const seal = preserve.querySelector('[data-seal]');
  const edit = preserve.querySelector('[data-preservation-edit]');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const palette = {
    envelope: [['Dusty pink','#D9A5B6'],['Sage green','#A4B39A'],['Lavender','#BEB0D4'],['Mustard yellow','#E4C36C']],
    paper: [['Cream','#FFF8E8'],['Blush pink','#F3C9C4'],['Pale green','#E2E8CD'],['Pale lavender','#DED5E9']],
  };
  const defaults = {envelope:palette.envelope[0][1],paper:palette.paper[0][1]};
  let choices = {...defaults,...ClayStudio.stationery()};
  let closed = false;
  let busy = false;
  let sealing = false;
  let visit = 0;
  const pause = (milliseconds) => new Promise(resolve => setTimeout(resolve, reduceMotion.matches ? 0 : milliseconds));

  const {paintTalisman}=ClayArt;

  function tint(hex, rgb, strength) {
    const number = Number.parseInt(hex.slice(1),16);
    const original = [number >> 16, (number >> 8) & 255, number & 255];
    return 'rgb('+original.map((channel,i)=>Math.round(channel*(1-strength)+rgb[i]*strength)).join(',')+')';
  }

  function paintSealed(canvas, colour) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.save();
    ctx.scale(canvas.width/400,canvas.height/218);
    const fill = (path,paint) => {
      ctx.fillStyle=paint;
      ctx.fill(new Path2D(path));
    };
    const paperLight = ctx.createLinearGradient(12,5,360,213);
    paperLight.addColorStop(0,tint(colour,[255,255,255],.12));
    paperLight.addColorStop(1,tint(colour,[93,63,71],.07));
    fill('M1 1H399V217H1Z',paperLight);
    fill('M399 1 199 125 399 217Z',tint(colour,[93,63,71],.075));
    fill('M1 217 200 116 399 217Z',tint(colour,[255,255,255],.12));
    fill('M1 1H399L205 131Q200 135 195 131Z',tint(colour,[93,63,71],.18));
    fill('M1 1H399L204 127Q200 130 196 127Z',tint(colour,[255,255,255],.16));
    ctx.clip(new Path2D('M1 1H399V217H1Z'));
    ctx.lineWidth=.55;
    for(let i=0;i<530;i++) {
      const x=(i*79.379)%400, y=(i*113.761)%218;
      ctx.strokeStyle=i%3===0?'#68504620':'#ffffff29';
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x+1.4+i%4*.5,y+Math.sin(i)*.8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function recolour() {
    envelope.style.setProperty('--envelope',choices.envelope);
    envelope.style.setProperty('--paper',choices.paper);
    for (const button of preserve.querySelectorAll('[data-colour]')) {
      button.setAttribute('aria-pressed',String(choices[button.dataset.layer]===button.dataset.colour));
    }
  }

  for (const group of preserve.querySelectorAll('[data-stationery]')) {
    const layer=group.dataset.stationery;
    for (const [name,colour] of palette[layer]) {
      const button=document.createElement('button');
      button.type='button';
      button.title=name;
      button.setAttribute('aria-label',name);
      button.dataset.layer=layer;
      button.dataset.colour=colour;
      button.style.setProperty('--swatch',colour);
      button.addEventListener('click',()=>{
        if (sealing) return;
        choices={...choices,[layer]:colour};
        const stored=ClayStudio.storeStationery(choices);
        preserve.querySelector('.memory-status').textContent=stored?'':'Local storage is unavailable.';
        recolour();
      });
      group.append(button);
    }
  }

  function syncEnvelope() {
    envelope.dataset.closed=String(closed);
    front.setAttribute('aria-expanded',String(!closed));
    front.setAttribute('aria-label',closed?'Open envelope':'Close envelope');
    envelope.querySelector('.memory-paper').inert=closed;
  }

  async function fold(nextClosed) {
    if (busy || closed===nextClosed) return;
    const currentVisit=visit;
    busy=true;
    closed=nextClosed;
    syncEnvelope();
    await pause(1570);
    if (currentVisit!==visit) return;
    if (closed && !reduceMotion.matches) {
      const press=envelope.animate([
        {transform:'scale(1)'},
        {transform:'scale(1.008,.985)',offset:.45},
        {transform:'scale(1)'},
      ],{duration:270,easing:'ease-in-out'});
      await press.finished.catch(()=>{});
    }
    if (currentVisit===visit) busy=false;
  }

  front.addEventListener('click',()=>{if (!sealing) void fold(!closed);});
  letter.addEventListener('click',()=>{
    if (!sealing && !window.getSelection()?.toString()) {
      front.focus({preventScroll:true});
      void fold(true);
    }
  });

  function enterPreservation() {
    ++visit;
    busy=false;
    sealing=false;
    closed=false;
    choices={...defaults,...ClayStudio.stationery()};
    content.classList.remove('is-sealing','is-departing');
    seal.disabled=false;
    edit.disabled=false;
    preserve.querySelector('.memory-status').textContent='';
    for (const animation of envelope.getAnimations()) animation.cancel();
    envelope.classList.add('envelope-reset');
    syncEnvelope();
    void envelope.offsetWidth;
    envelope.classList.remove('envelope-reset');
    const draft=ClayStudio.preview();
    letter.querySelector('[data-private-letter]').textContent=draft.letter;
    letter.scrollTop=0;
    paintTalisman(preserve.querySelector('.preserved-talisman'),draft.model);
    recolour();
  }

  edit.addEventListener('click',()=>{if(!sealing) showPage(5,true);});
  seal.addEventListener('click',async()=>{
    if (sealing || busy) return;
    const currentVisit=visit;
    sealing=true;
    seal.disabled=true;
    edit.disabled=true;
    const stored=ClayStudio.finish(choices);
    if (!closed) await fold(true);
    if (currentVisit!==visit) return;
    content.classList.add('is-sealing');
    void content.offsetWidth;
    content.classList.add('is-departing');
    await pause(440);
    if (currentVisit!==visit) return;
    showPage(7,true);
    cherish.querySelector('.memory-status').textContent=stored?'':'Local storage is unavailable. Save image is still available.';
  });
  preserve.addEventListener('site:leave',()=>{++visit;});
  preserve.addEventListener('site:enter',enterPreservation);
  if (!preserve.hidden) enterPreservation();

  const scene=cherish.querySelector('.keepsake-scene');
  const figure=scene.querySelector('.keepsake-figure');
  const layers=[...figure.querySelectorAll('canvas')];
  const save=cherish.querySelector('[data-keepsake-export]');
  let feedback=[];
  figure.addEventListener('pointerenter',event=>{
    if(reduceMotion.matches || event.pointerType==='touch' || !ClayStudio.finished() || !figure.classList.contains('is-settled')) return;
    for(const animation of feedback) animation.cancel();
    feedback=layers.map(layer=>{
      const side=Number(getComputedStyle(layer).getPropertyValue('--palm-side'));
      const squeeze=side ? 'translateX('+(-side*2.5)+'px)' :
        layer.classList.contains('keepsake-envelope')?'translateY(1.5px)':'scale(1.022,.977)';
      return layer.animate([
      {transform:'none'},
      {transform:squeeze,offset:.38},
      {transform:'none',offset:.76},
      {transform:'none'},
      ],{duration:690,easing:'ease-out',id:'keepsake-hug'});
    });
  });
  let settleTimer;
  cherish.addEventListener('site:leave',()=>{
    clearTimeout(settleTimer);
    figure.classList.remove('is-settled');
    for(const animation of feedback) animation.cancel();
  });
  const message=cherish.querySelector('.memory-status');
  function enterCherishing() {
    const finished=ClayStudio.finished();
    figure.classList.remove('is-settled');
    KeepsakeHug.paint(figure,finished?.model,finished?.stationery?.envelope ?? defaults.envelope,paintSealed);
    clearTimeout(settleTimer);
    settleTimer=setTimeout(()=>figure.classList.add('is-settled'),reduceMotion.matches?0:2700);
    save.disabled=!finished;
    message.textContent=finished?'':'Finish your talisman in the workshop to see it here.';
  }
  cherish.addEventListener('site:enter',enterCherishing);
  if (!cherish.hidden) enterCherishing();
  cherish.querySelector('[data-keepsake-edit]').addEventListener('click',()=>showPage(5,true));
  cherish.querySelector('.keepsake-next').addEventListener('click',event=>{
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    document.getElementById('talisman-film').scrollIntoView({behavior: reducedPageMotion.matches ? 'instant' : 'smooth'});
  });

  function drawLayer(ctx, box, image) {
    ctx.drawImage(image,box.offsetLeft,box.offsetTop,box.offsetWidth,box.offsetHeight);
  }
  function drawMessage(ctx, paragraph) {
    const css=getComputedStyle(paragraph);
    ctx.fillStyle=css.color;
    ctx.font=css.fontWeight+' '+css.fontSize+' '+css.fontFamily;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(paragraph.textContent,scene.clientWidth/2,paragraph.offsetTop+paragraph.offsetHeight/2);
  }
  save.addEventListener('click',async()=>{
    if (!ClayStudio.finished() || save.disabled) return;
    save.disabled=true;
    try {
      const output=document.createElement('canvas');
      output.width=2000;
      const scale=output.width/scene.clientWidth;
      output.height=Math.round(scene.clientHeight*scale);
      const ctx=output.getContext('2d');
      ctx.scale(scale,scale);
      ctx.fillStyle=getComputedStyle(cherish).backgroundColor;
      ctx.fillRect(0,0,scene.clientWidth,scene.clientHeight);
      for(const layer of layers) drawLayer(ctx,figure,layer);
      drawMessage(ctx,scene.querySelector('.keepsake-message'));
      drawMessage(ctx,scene.querySelector('.keepsake-subtitle'));
      const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
      if (!blob) throw new Error('PNG generation failed');
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;
      link.download='my-scar-talisman.png';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    } catch {
      message.textContent='The image could not be saved. Please try again.';
    } finally {
      save.disabled=!ClayStudio.finished();
    }
  });
})();
