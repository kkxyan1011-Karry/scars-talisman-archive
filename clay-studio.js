(() => {
  const {area, validOutline, constrainOutline, colors, shapes, materials, decorations, outline, contour, decorate, clay, loop} = ClayArt;
  const page = document.querySelector('.creation-page');
  const get = (s) => page.querySelector(s);
  const canvas = get('.clay-canvas');
  const ctx = canvas.getContext('2d');
  const letter = get('textarea');
  const status = get('.clay-status');
  const selection = get('.clay-selection');
  const deleteControl = get('.clay-piece-delete');
  let deleteIndex=-1, deleteTimer;
  const storageKey = 'scars.clay-studio.v1';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const blank = {points:outline('Freeform'), shape:'Freeform', material:'Classic', color:1, pieces:[], size:100, angle:0, flip:1};
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
  let model = saved?.draft ?? structuredClone(blank);
  let finished = saved?.finished;
  let workId = saved?.workId ?? finished?.id;
  let stationery = saved?.stationery ?? finished?.stationery;
  let prepared;
  let selected = -1;
  let tool = 'Drag';
  let gesture;
  let hint;
  let visualPoints;
  let visualReset;
  let frame;
  let placed;
  let rangeStart;
  const undo = [], redo = [];
  const resetHistory = new WeakSet();
  const copy = (value) => structuredClone(value);
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const clamp = (value,min,max) => Math.max(min,Math.min(max,value));

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify({draft:model, letter:letter.value, finished, stationery, workId}));
      return true;
    } catch {
      status.textContent = 'Local storage is unavailable. You can still download your talisman.';
      return false;
    }
  }

  function checkpoint(before) {
    if (JSON.stringify(before) !== JSON.stringify(model)) {
      undo.push(before);
      if (undo.length > 60) undo.shift();
      redo.length = 0;
      persist();
    }
    sync();
  }

  function transform(target, state, center = {x:240,y:200}) {
    target.translate(center.x,center.y);
    target.rotate(state.angle * Math.PI/180);
    target.scale(state.size/100 * state.flip,state.size/100);
  }

  function modelPoint(point) {
    const angle = model.angle * Math.PI/180, scale = model.size/100;
    const x = (point.x-240)/scale, y = (point.y-200)/scale;
    return {x:(x*Math.cos(angle)+y*Math.sin(angle))*model.flip,y:y*Math.cos(angle)-x*Math.sin(angle)};
  }

  function contains(points, point) {
    return ctx.isPointInPath(contour(points),point.x,point.y);
  }

  function nearest(points, point) {
    return points.reduce((best,p,i) => distance(p,point) < distance(points[best],point) ? i : best,0);
  }

  function pin(piece, points, inset = 12) {
    if (contains(points,piece)) {
      const edge = points[nearest(points,piece)];
      if (distance(edge,piece) >= inset) return;
    }
    const guess = centroid(points);
    const edge = points[nearest(points,piece)];
    for (let i=1;i<=5;i++) {
      const x = edge.x + (guess.x-edge.x)*i*.1;
      const y = edge.y + (guess.y-edge.y)*i*.1;
      if (contains(points,{x,y})) {
        Object.assign(piece,{x,y});
        return;
      }
    }
    const home = interior(points);
    Object.assign(piece,home);
  }

  function centroid(points) {
    return points.reduce((p,q)=>({x:p.x+q.x/points.length,y:p.y+q.y/points.length}),{x:0,y:0});
  }

  function interior(points) {
    const c = centroid(points);
    if (contains(points,c)) return c;
    for (let radius=15;radius<=180;radius+=15) {
      for (let a=0;a<8;a++) {
        const p = {x:c.x+radius*Math.cos(a*Math.PI/4),y:c.y+radius*Math.sin(a*Math.PI/4)};
        if (contains(points,p)) return p;
      }
    }
    return {x:0,y:0};
  }

  function drawPiece(target,piece,scale=1) {
    target.save();
    target.translate(piece.x,piece.y);
    target.rotate(piece.angle*Math.PI/180);
    target.scale(piece.size*scale,piece.size*scale);
    decorate(target,piece.kind,true);
    target.restore();
  }

  function render(target, state, {editor=false, points=state.points, center}={}) {
    target.setTransform(1,0,0,1,0,0);
    target.clearRect(0,0,target.canvas.width,target.canvas.height);
    target.save();
    target.scale(target.canvas.width/480,target.canvas.height/400);
    transform(target,state,center);
    clay(target,points,colors[state.color][1],state.material,editor);
    target.save();
    target.clip(contour(points));
    state.pieces.forEach((piece,i) => {
      const age = placed?.index === i && editor ? (performance.now()-placed.time)/260 : 1;
      drawPiece(target,piece,age<1 ? 1-.12*Math.sin(Math.PI*age) : 1);
    });
    target.restore();

    if (editor && selected >= 0 && state.pieces[selected]) {
      const piece = state.pieces[selected];
      target.beginPath();
      target.arc(piece.x,piece.y,25*piece.size,0,Math.PI*2);
      target.setLineDash([3,4]);
      target.lineWidth = 1.3;
      target.strokeStyle = '#805b66';
      target.stroke();
    }
    if (editor && hint && !gesture) {
      target.beginPath(); target.arc(hint.x,hint.y,4.5,0,Math.PI*2);
      target.fillStyle = '#fff4ed'; target.fill();
      target.lineWidth = 1.2; target.strokeStyle = '#947079'; target.stroke();
    }
    target.restore();
  }

  function draw() {
    if (visualReset?.previous) {
      render(ctx,model,{editor:true});
      ctx.save();
      ctx.globalAlpha=1-visualReset.progress;
      ctx.drawImage(visualReset.previous,0,0);
      ctx.restore();
      return;
    }
    render(ctx,visualReset?.state ?? model,{editor:true,points:visualReset?.state?.points ?? visualPoints ?? model.points});
  }

  function repaint() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      draw();
      positionDeleteControl();
    });
  }

  function sync() {
    for (const button of page.querySelectorAll('[data-choice]')) {
      const {choice, value} = button.dataset;
      if (choice !== 'decoration') button.setAttribute('aria-pressed',String(String(model[choice]) === value));
    }
    for (const button of page.querySelectorAll('[data-tool]')) button.setAttribute('aria-pressed',String(button.dataset.tool === tool));
    get('[data-command="undo"]').disabled = !undo.length;
    get('[data-command="redo"]').disabled = !redo.length;
    resetControl.disabled = !canReset();
    if (resetControl.disabled) cancelResetConfirmation();
    get('[data-size]').value = model.size;
    const piece = model.pieces[selected];
    selection.hidden = !piece;
    if (piece) {
      get('[data-decoration-size]').value = Math.round(piece.size*100);
      get('[data-decoration-angle]').value = piece.angle;
    }
    repaint();
  }

  let morphToken = 0;

  function cancelMorph() {
    ++morphToken;
    visualPoints=undefined;
    visualReset=undefined;
  }

  function canReset() {
    return model.shape!==blank.shape || model.material!==blank.material || model.color!==blank.color ||
      model.size!==blank.size || model.angle!==blank.angle || model.flip!==blank.flip ||
      model.pieces.length>0 || model.points.some((p,i)=>p.x!==blank.points[i].x || p.y!==blank.points[i].y);
  }

  function animateReset(before) {
    cancelMorph();
    if (reduceMotion.matches) return;
    const after=model;
    const interpolate=(a,b,t)=>a+(b-a)*t;
    const pointsAt=t=>after.points.map((p,i)=>({
      x:interpolate(before.points[i].x,p.x,t),y:interpolate(before.points[i].y,p.y,t),
    }));
    const sameAppearance=before.color===after.color && before.material===after.material &&
      before.flip===after.flip && before.angle===after.angle && before.pieces.length===after.pieces.length;
    const safe=sameAppearance && Array.from({length:13},(_,i)=>(i+1)/14).every(t=>validOutline(pointsAt(t)));
    let previous;
    // A highly folded-over correspondence may cross mid-transition even though both
    // endpoints are valid. Blend the two intact silhouettes in that case.
    if (!safe) {
      previous=document.createElement('canvas');
      previous.width=canvas.width;
      previous.height=canvas.height;
      render(previous.getContext('2d'),before);
    }
    const token=morphToken, start=performance.now();
    function step(now) {
      if(token!==morphToken) return;
      const elapsed=clamp((now-start)/660,0,1);
      const t=elapsed*elapsed*(3-2*elapsed);
      if(elapsed===1) {
        visualReset=undefined;
      } else if(previous) {
        visualReset={previous,progress:t};
      } else {
        const points=pointsAt(t);
        if(validOutline(points)) {
          const pieces=after.pieces.map((p,i)=>{
            const start=before.pieces[i];
            if(!start) return p;
            const placed={...p,x:interpolate(start.x,p.x,t),y:interpolate(start.y,p.y,t)};
            if(!contains(points,placed)) pin(placed,points);
            return placed;
          });
          visualReset={state:{...after,points,pieces,size:interpolate(before.size,after.size,t)}};
        }
      }
      repaint();
      if(elapsed<1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function resetShape() {
    if(gesture) return;
    if(!canReset()) return;
    const before=copy(model);
    model=copy(blank);
    selected=-1;
    tool='Drag';
    hint=undefined;
    clearDeleteControl();
    resetHistory.add(before);
    checkpoint(before);
    animateReset(before);
  }
  function changeShape(shape) {
    if (shape === model.shape && JSON.stringify(model.points) === JSON.stringify(outline(shape))) return;
    const before = copy(model);
    const initial = visualReset?.state?.points ?? visualPoints ?? before.points;
    visualReset=undefined;
    model.shape = shape;
    model.points = outline(shape);
    model.pieces.forEach(p => pin(p,model.points));
    checkpoint(before);
    const token = ++morphToken;
    if (reduceMotion.matches) { visualPoints = undefined; return; }
    const start = performance.now();
    function morph(now) {
      if (token !== morphToken) return;
      const progress = clamp((now-start)/320,0,1);
      const t = 1-(1-progress)**3;
      visualPoints = progress === 1 ? undefined : model.points.map((p,i)=>({
        x:initial[i].x+(p.x-initial[i].x)*t,y:initial[i].y+(p.y-initial[i].y)*t,
      }));
      repaint();
      if (progress < 1) requestAnimationFrame(morph);
    }
    requestAnimationFrame(morph);
  }

  function buttonWithIcon(name, type, value, paint) {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = name;
    button.setAttribute('aria-label',name);
    button.dataset.choice = type;
    button.dataset.value = value;
    const icon = document.createElement('canvas');
    icon.width = icon.height = 88;
    icon.setAttribute('aria-hidden','true');
    const pen = icon.getContext('2d');
    pen.translate(44,44);
    paint(pen);
    button.append(icon);
    return button;
  }

  function fillChoices(type, choices, make) {
    const group = get('[data-choices="' + type + '"]');
    for (const [index,entry] of choices.entries()) group.append(make(entry,index));
  }

  let choicesReady = false;
  function prepareChoices() {
    if (choicesReady) return;
    choicesReady = true;
    fillChoices('material',materials, (name,index) => buttonWithIcon(name,'material',name,pen=>{
      pen.scale(.26,.26);
      clay(pen,outline('Freeform'),['#e1aa9c','#d5ad8f','#e5cb9e','#b7b2ad'][index],name);
    }));
    fillChoices('shape',shapes,name=>buttonWithIcon(name,'shape',name,pen=>{
      pen.scale(.25,.25);
      pen.fillStyle='#ab7d76';
      pen.fill(contour(outline(name)));
    }));
    fillChoices('color',colors,([name,color],index)=>buttonWithIcon(name,'color',index,pen=>{
      pen.scale(.3,.3);
      clay(pen,outline('Circle'),color,'Classic');
    }));
    fillChoices('decoration',decorations,name=>{
      const button=buttonWithIcon(name,'decoration',name,pen=>{
        pen.scale(1.55,1.55);
        decorate(pen,name);
      });
      bindDecoration(button);
      return button;
    });
  }

  const icons = {
    Drag:'M8 13V6a1.5 1.5 0 0 1 3 0v4-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v5-2a1.5 1.5 0 0 1 3 0v5c0 5-3 8-7 8-2 0-4-1-6-4l-3-4a1.6 1.6 0 0 1 2-2z',
    Add:'M12 5v14M5 12h14', Remove:'M5 12h14', Smooth:'M3 14c4-9 7-9 10-3s5 7 8-1',
    undo:'M9 5l-5 5 5 5M4 10h10a6 6 0 0 1 6 6v2',
    redo:'M15 5l5 5-5 5m5-5H10a6 6 0 0 0-6 6v2',
    rotate:'M20.2 15.7c-2.3 2.3-8.4.2-12.4-3.8S1.7 1.8 4 3.9c1.8-1.6 6.2-.4 10 2.9m2.7 2.4c2.3 2.9 3.6 5.9 3.5 7.5M15 17l5.2-.3.3-5.2M7 18.5c-2.2.8-4 .7-4.9-.2-1.6-1.6 0-5.8 3.4-9.5S13.8 3.2 16 4.5c1.5.9 1.2 3.3-.2 6',
    reset:'M3 12a9 9 0 1 0 2.5-6.2L3 8m0-5v5h5',
    flip:'M12 3v18M9 5l-6 13h6zm6 0 6 13h-6z',
  };
  for (const name of ['Drag','Add','Remove','Smooth','undo','redo','reset']) {
    const button = document.createElement('button');
    button.type='button';
    const label = {Drag:'Sculpt', Add:'Add clay', Remove:'Remove clay', undo:'Undo', redo:'Redo', reset:'Reset'}[name] ?? name;
    button.setAttribute('aria-label',label);
    if (['undo','redo','reset'].includes(name)) button.dataset.command=name;
    else button.dataset.tool=name;
    get('.clay-tools').append(button);
  }
  for (const button of page.querySelectorAll('.clay-tools button, .clay-adjust button')) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',icons[button.dataset.tool ?? button.dataset.command]);
    svg.append(path); button.append(svg);
  }

  const resetControl = get('[data-command="reset"]');
  let resetConfirmation;
  function cancelResetConfirmation() {
    if (resetConfirmation === undefined) return;
    clearTimeout(resetConfirmation);
    resetConfirmation=undefined;
    delete resetControl.dataset.confirmReset;
    resetControl.setAttribute('aria-label','Reset');
  }

  function requestReset() {
    if (resetConfirmation !== undefined) {
      cancelResetConfirmation();
      resetShape();
      return;
    }
    endTooltip();
    resetControl.dataset.confirmReset='';
    resetControl.setAttribute('aria-label','Confirm?');
    resetConfirmation=setTimeout(cancelResetConfirmation,3000);
  }

  function dismissResetOutside(event) {
    if (!resetControl.contains(event.target)) cancelResetConfirmation();
  }
  document.addEventListener('pointerdown',dismissResetOutside,true);
  document.addEventListener('click',dismissResetOutside,true);
  page.addEventListener('site:leave',cancelResetConfirmation);

  const worktop = get('.clay-worktop');

  function clearDeleteControl() {
    clearTimeout(deleteTimer);
    deleteTimer=undefined;
    deleteIndex=-1;
    deleteControl.hidden=true;
  }

  function positionDeleteControl() {
    const piece=model.pieces[deleteIndex];
    if(!piece || gesture || visualReset) {
      deleteControl.hidden=true;
      return;
    }
    const angle=model.angle*Math.PI/180, scale=model.size/100;
    const x=piece.x*model.flip, y=piece.y;
    const cx=240+(x*Math.cos(angle)-y*Math.sin(angle))*scale;
    const cy=200+(x*Math.sin(angle)+y*Math.cos(angle))*scale;
    const reach=16*piece.size*scale;
    deleteControl.style.left=(canvas.offsetLeft+(cx+reach)/480*canvas.offsetWidth)+'px';
    deleteControl.style.top=(canvas.offsetTop+(cy-reach)/400*canvas.offsetHeight)+'px';
    deleteControl.hidden=false;
  }

  function showDeleteControl(index) {
    clearTimeout(deleteTimer);
    deleteTimer=undefined;
    deleteIndex=index;
    positionDeleteControl();
  }

  function leaveDeleteControl() {
    if(deleteTimer===undefined) deleteTimer=setTimeout(clearDeleteControl,170);
  }

  const pieceAt = point => model.pieces.findLastIndex(p=>distance(p,point)<23*p.size);
  new ResizeObserver(positionDeleteControl).observe(canvas);
  deleteControl.addEventListener('pointerenter',()=>{clearTimeout(deleteTimer);deleteTimer=undefined;});
  deleteControl.addEventListener('pointerleave',leaveDeleteControl);
  deleteControl.addEventListener('blur',clearDeleteControl);
  function deleteDecoration(index) {
    if(!model.pieces[index]) return;
    const before=copy(model);
    model.pieces.splice(index,1);
    if(selected===index) selected=-1;
    else if(selected>index) selected--;
    clearDeleteControl();
    checkpoint(before);
  }
  const tooltip = document.createElement('span');
  tooltip.className = 'clay-tooltip';
  tooltip.setAttribute('aria-hidden','true');
  tooltip.setAttribute('popover','manual');
  worktop.append(tooltip);
  let hoverTool, tooltipTimer, closeTimer;
  let hoverX, hoverY;

  function hideTooltip() {
    clearTimeout(tooltipTimer);
    tooltip.classList.remove('is-visible');
    if (tooltip.matches(':popover-open')) {
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => tooltip.hidePopover(),150);
    }
  }

  function trackTooltip(event) {
    if (event.pointerType === 'touch' || event.buttons) return;
    const target = event.target.closest('.clay-tools button, .clay-adjust button, .clay-adjust label') ?? Array.from(worktop.querySelectorAll('.clay-tools button:disabled')).find(button => {
      const box = button.getBoundingClientRect();
      return event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    });
    if (target === hoverTool && Math.hypot(event.clientX-hoverX,event.clientY-hoverY)<4) return;
    hoverTool = target;
    hoverX = event.clientX;
    hoverY = event.clientY;
    hideTooltip();
    if (!target || target.hasAttribute("data-confirm-reset")) return;
    tooltipTimer = setTimeout(() => {
      clearTimeout(closeTimer);
      tooltip.textContent = target.getAttribute('aria-label') ?? 'Size';
      if (!tooltip.matches(':popover-open')) tooltip.showPopover();
      const half = tooltip.offsetWidth / 2;
      tooltip.style.left = clamp(hoverX,half+6,document.documentElement.clientWidth-half-6)+'px';
      tooltip.style.top = hoverY-12+'px';
      tooltip.getBoundingClientRect();
      tooltip.classList.add('is-visible');
    },380);
  }

  function endTooltip() {
    hoverTool = undefined;
    hideTooltip();
  }

  worktop.addEventListener('pointermove',trackTooltip);
  worktop.addEventListener('pointerleave',endTooltip);
  worktop.addEventListener('pointerdown',endTooltip);
  page.addEventListener('site:leave',endTooltip);
  window.addEventListener('scroll',endTooltip,{passive:true});

  function add(kind,point) {
    if (!contains(model.points,point)) return;
    const before = copy(model);
    const piece = {kind,...point,size:.8,angle:0};
    pin(piece,model.points);
    selected = model.pieces.push(piece)-1;
    checkpoint(before);
    if (reduceMotion.matches) return;
    placed = {index:selected,time:performance.now()};
    const placement = placed;
    const animate = () => {
      if (placed !== placement) return;
      repaint();
      if (performance.now()-placement.time < 260) requestAnimationFrame(animate);
      else placed = null;
    };
    requestAnimationFrame(animate);
  }

  function pointerAt(event) {
    const box = canvas.getBoundingClientRect();
    return modelPoint({x:(event.clientX-box.left)/box.width*480,y:(event.clientY-box.top)/box.height*400});
  }

  function sculpt(point) {
    const {base, anchor, start, before, initialArea} = gesture;
    const dx=point.x-start.x, dy=point.y-start.y;
    const travel=Math.hypot(dx,dy);
    const softness=travel ? 122*Math.tanh(travel/122)/travel : 1;
    const prev=base[loop(anchor-3)], next=base[loop(anchor+3)];
    const tangent={x:next.x-prev.x,y:next.y-prev.y};
    const normalScale=Math.sign(initialArea)/(Math.hypot(tangent.x,tangent.y)||1);
    const brushForce=Math.min(38,9+travel*.47);
    const brushDirection=gesture.tool==='Add'?1:gesture.tool==='Remove'?-1:0;
    const brushOffset=normalScale*brushForce*brushDirection;
    const drag=brushDirection ?
      {x:tangent.y*brushOffset,y:-tangent.x*brushOffset} :
      {x:dx*softness,y:dy*softness};
    const target=base.map((p,i)=>{
      const separation=Math.min(Math.abs(i-anchor),base.length-Math.abs(i-anchor));
      const t=Math.min(1,separation/19);
      const weight=(1-t*t)**3;
      const nearby=base[loop(i-4)], far=base[loop(i+4)];
      const smooth=Math.min(.85,brushForce/25)*weight;
      const change=gesture.tool==='Smooth' ?
        {x:((nearby.x+far.x)/2-p.x)*smooth,y:((nearby.y+far.y)/2-p.y)*smooth} :
        {x:drag.x*weight,y:drag.y*weight};
      return {
        x:clamp(p.x+change.x,Math.min(-164,p.x),Math.max(164,p.x)),
        y:clamp(p.y+change.y,Math.min(-143,p.y),Math.max(143,p.y)),
      };
    });
    const accepted=constrainOutline(base,model.points,target,gesture.areaReference);
    if (accepted===model.points) return;
    model.points=accepted;
    model.pieces = before.pieces.map(piece=>{
      const index = nearest(base,piece);
      const influence = Math.max(0,1-distance(piece,base[index])/90);
      const moved = { ...piece,
        x:piece.x+(model.points[index].x-base[index].x)*influence,
        y:piece.y+(model.points[index].y-base[index].y)*influence,
      };
      if (!contains(model.points,moved)) pin(moved,model.points);
      return moved;
    });
    repaint();
  }

  canvas.addEventListener('pointerdown',event=>{
    if (event.button!==0 || gesture) return;
    cancelMorph();
    const point=pointerAt(event);
    const pieceIndex=pieceAt(point);
    const anchor=nearest(model.points,point);
    if (pieceIndex<0 && distance(model.points[anchor],point)>34) {
      selected=-1; clearDeleteControl(); sync(); return;
    }
    canvas.setPointerCapture(event.pointerId);
    selected=pieceIndex;
    clearDeleteControl();
    const before=copy(model);
    const initialArea=area(before.points);
    // Use the preset as a lower bound across repeated removal gestures.
    const areaReference=tool==='Remove' ?
      Math.sign(initialArea)*Math.max(Math.abs(initialArea),Math.abs(area(outline(before.shape)))) : initialArea;
    gesture={id:event.pointerId,before,start:point,anchor,base:before.points,tool,initialArea,areaReference};
    if (pieceIndex<0 && tool!=='Drag') sculpt(point);
    sync();
  });

  canvas.addEventListener('pointermove',event=>{
    const point=pointerAt(event);
    if (!gesture) {
      const index=pieceAt(point);
      if(index>=0) showDeleteControl(index);
      else if(deleteIndex>=0) {
        const hit=deleteControl.getBoundingClientRect();
        if(event.clientX<hit.left-16 || event.clientX>hit.right+16 ||
           event.clientY<hit.top-16 || event.clientY>hit.bottom+16) leaveDeleteControl();
      }
      const edge=model.points[nearest(model.points,point)];
      hint=distance(edge,point)<27?edge:undefined;
      repaint();
      return;
    }
    if (gesture.id!==event.pointerId) return;
    const piece=model.pieces[selected];
    if (piece) {
      const original=gesture.before.pieces[selected];
      Object.assign(piece,{x:original.x+point.x-gesture.start.x,y:original.y+point.y-gesture.start.y});
      pin(piece,model.points);
      repaint();
    } else {
      sculpt(point);
    }
  });
  canvas.addEventListener('pointerleave',()=>{hint=undefined;leaveDeleteControl();repaint();});
  function endCanvas(event) {
    if (event.pointerId!==gesture?.id) return;
    const before=gesture.before;
    gesture=undefined;
    checkpoint(before);
    if(selected>=0) showDeleteControl(selected);
  }
  for (const event of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(event,endCanvas);

  function bindDecoration(button) {
    let drag;
    button.addEventListener('pointerdown',event=>{
      if (event.button!==0 || drag) return;
      button.setPointerCapture(event.pointerId);
      drag={id:event.pointerId,x:event.clientX,y:event.clientY};
    });
    button.addEventListener('pointermove',event=>{
      if (drag?.id!==event.pointerId) return;
      if (!drag.ghost && Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>5) {
        drag.ghost=document.createElement('canvas');
        drag.ghost.className='clay-ghost';
        drag.ghost.width=drag.ghost.height=88;
        drag.ghost.getContext('2d').drawImage(button.firstChild,0,0);
        page.append(drag.ghost);
      }
      if (drag.ghost) Object.assign(drag.ghost.style,{left:event.clientX+'px',top:event.clientY+'px'});
    });
    function end(event) {
      if (drag?.id!==event.pointerId) return;
      if (event.type==='pointerup') {
        if (!drag.ghost || (event.clientX>=canvas.getBoundingClientRect().left && event.clientX<=canvas.getBoundingClientRect().right)) {
          add(button.dataset.value,drag.ghost?pointerAt(event):interior(model.points));
        }
      }
      drag.ghost?.remove();
      drag=undefined;
    }
    for (const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event,end);
    button.addEventListener('click',event=>{if (event.detail===0) add(button.dataset.value,interior(model.points));});
  }

  for (const input of page.querySelectorAll('input[type="range"]')) {
    input.addEventListener('input',()=>{
      if(!rangeStart) cancelMorph();
      rangeStart ??= copy(model);
      const value=Number(input.value);
      if (input.hasAttribute('data-size')) model.size=value;
      else if (model.pieces[selected]) {
        const piece=model.pieces[selected];
        if (input.hasAttribute('data-decoration-size')) piece.size=value/100;
        else piece.angle=value;
      }
      repaint();
    });
    input.addEventListener('change',()=>{
      if (rangeStart) checkpoint(rangeStart);
      rangeStart=undefined;
    });
  }

  function handleClick(event) {
    const button=event.target.closest('button');
    if (!button) return;
    const {choice,value,tool:mode,command}=button.dataset;
    if (choice==='shape') {clearDeleteControl();changeShape(value);}
    if (choice==='material' || choice==='color') {
      const before=copy(model);
      model[choice]=choice==='color'?Number(value):value;
      checkpoint(before);
    }
    if (mode) {tool=mode;selected=-1;clearDeleteControl();sync();}
    if (command==='reset') requestReset();
    if (command==='undo' || command==='redo') {
      const from=command==='undo'?undo:redo, to=command==='undo'?redo:undo;
      if (from.length) {
        cancelMorph();
        const previous=copy(model), next=from.pop();
        const isReset=resetHistory.has(next);
        if(isReset) resetHistory.add(previous);
        to.push(previous);
        model=next;
        selected=-1;
        clearDeleteControl();
        persist(); sync();
        if(isReset) animateReset(previous);
      }
    }
    if (command==='delete-piece') deleteDecoration(deleteIndex);
    if (command==='delete') deleteDecoration(selected);
    if (['rotate','flip'].includes(command)) {
      const before=copy(model);
      if (command==='rotate') model.angle=(model.angle+15)%360;
      if (command==='flip') model.flip*=-1;
      checkpoint(before);
    }
  }
  page.addEventListener('click',handleClick);

  letter.value=saved?.letter ?? '';
  const count=get('output');
  function updateLetter() {count.value=letter.value.length+' / 500';}
  updateLetter();
  letter.addEventListener('input',()=>{letter.dataset.started='';updateLetter();persist();});
  get('.clay-letter').addEventListener('submit',event=>{
    event.preventDefault();
    prepared={model:copy(model),letter:letter.value};
    persist();
    showPage(6,true);
  });
  window.ClayStudio = {
    preview: () => prepared ?? {model,letter:letter.value},
    finished: () => finished,
    collectiveWork() {
      if (!finished) return;
      if (!workId) {
        workId=crypto.randomUUID();
        finished.id=workId;
        persist();
      }
      return {id:workId,model:finished.model};
    },
    stationery: () => stationery,
    storeStationery(selection) {
      stationery={...selection};
      return persist();
    },
    finish(selection) {
      stationery={...selection};
      workId ??= crypto.randomUUID();
      finished={id:workId,model:copy((prepared ?? {model}).model),letter:prepared?.letter ?? letter.value,stationery};
      const stored=persist();
      document.dispatchEvent(new Event('clay:finished'));
      return stored;
    },
  };
  // Drafts saved by earlier builds may already contain a crossing. Keep a copy
  // in storage until the next deliberate edit, and reopen on a usable outline.
  if (!validOutline(model.points)) {
    const fallback=outline(model.shape);
    const repaired=constrainOutline(fallback,fallback,model.points,area(fallback));
    model={...model,points:repaired,pieces:model.pieces.map(piece=>{
      const adjusted={...piece};
      pin(adjusted,repaired);
      return adjusted;
    })};
  }
  page.addEventListener('site:leave',()=>{hint=undefined;clearDeleteControl();cancelMorph();});
  function enterStudio() {
    prepareChoices();
    prepared=undefined;
    tool='Drag';
    sync();
  }
  page.addEventListener('site:enter',enterStudio);
  if (page.hasAttribute('data-page-active')) enterStudio();
})();
