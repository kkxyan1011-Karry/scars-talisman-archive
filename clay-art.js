window.ClayArt = (() => {
  const colors = [
    ['Cream white','#f3e7cd'], ['Peach pink','#eeb9aa'], ['Rose pink','#db93a4'],
    ['Coral red','#cf786a'], ['Cream yellow','#e8cb83'], ['Terracotta','#b47f66'],
    ['Spring green','#bcc483'], ['Sage green','#92a489'], ['Mint green','#a6c9b4'],
    ['Dusty blue','#93adbf'], ['Lilac','#bfa9cb'], ['Deep blue','#647a96'],
  ];
  const shapes = ['Freeform','Circle','Heart','Triangle','Flower','Crescent'];
  const materials = ['Classic','Grainy','Speckled','Marble'];
  const decorations = ['Flower','Leaf','Bow','Star','Heart','Bandage'];
  const count = 96;
  const loop = (i) => (i + count) % count;
  const length = (p) => Math.hypot(p.x, p.y);

  function triangle() {
    const vertices = [{x:-4,y:-128},{x:126,y:94},{x:-120,y:100}];
    const interpolate = (a,b,t) => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
    return vertices.flatMap((corner,i) => {
      const prev = vertices[(i+2)%3], next = vertices[(i+1)%3];
      const start = interpolate(corner,prev,.17), end = interpolate(corner,next,.17);
      const nextStart = interpolate(next,corner,.17);
      return Array.from({length:32},(_,j) => {
        if (j>=8) return interpolate(end,nextStart,(j-8)/24);
        const t = j/8;
        return interpolate(interpolate(start,corner,t),interpolate(corner,end,t),t);
      });
    });
  }

  function outline(shape) {
    if (shape === "Triangle") return triangle();
    return Array.from({length: count}, (_, i) => {
      const t = i / count * Math.PI * 2;
      const a = t - Math.PI / 2;
      const c = Math.cos(a), s = Math.sin(a);
      if (shape === 'Heart') return {
        x: 7.9 * Math.sin(t) ** 3 * 16,
        y: -7.6 * (13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t)) - 15,
      };
      if (shape === 'Crescent') {
        const outerRadius=116, innerRadius=94, shift=62;
        const joinX=(outerRadius**2-innerRadius**2+shift**2)/(2*shift);
        const outerJoin=Math.acos(joinX/outerRadius);
        const innerJoin=Math.acos((joinX-shift)/innerRadius);
        const outer=i<count/2;
        const part=(i%(count/2)+.5)/(count/2);
        const angle=outer ? outerJoin+(2*Math.PI-2*outerJoin)*part :
          -innerJoin-(2*Math.PI-2*innerJoin)*part;
        const radius=outer?outerRadius:innerRadius;
        return {x:(outer?0:shift)+radius*Math.cos(angle),y:radius*Math.sin(angle)};
      }
      let r = 120;
      if (shape === 'Star') {
        const part = i * 10 / count;
        r = 84 + 51 * Math.abs(1 - part % 2);
      }
      if (shape === 'Flower') r = 104 + 22 * Math.cos(5 * t);
      if (shape === 'Freeform') r = 116 + 5*Math.sin(3*t+.6) + 4*Math.cos(5*t) + 3*Math.sin(7*t);
      return {x: c*r*(shape === 'Freeform' ? 1.1 : 1), y: s*r*(shape === 'Freeform' ? .9 : 1)};
    });
  }

  function contour(points) {
    const path = new Path2D();
    const end = points.at(-1);
    path.moveTo((end.x + points[0].x)/2, (end.y + points[0].y)/2);
    points.forEach(({x,y},i) => {
      const next = points[loop(i+1)];
      path.quadraticCurveTo(x,y,(x+next.x)/2,(y+next.y)/2);
    });
    path.closePath();
    return path;
  }


  // Reject crossings on both the editable polygon and the quadratic curve we paint.
  const midpoint = (a,b) => ({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
  const gap = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const turn = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);

  function simple(points) {
    const segments = points.map((a,i) => {
      const b = points[(i+1)%points.length];
      return {a,b,left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),top:Math.min(a.y,b.y),bottom:Math.max(a.y,b.y)};
    });
    for (let i=0;i<segments.length;i++) {
      const first = segments[i];
      for (let j=i+2;j<segments.length-(i===0?1:0);j++) {
        const second = segments[j];
        if (first.right < second.left || second.right < first.left ||
            first.bottom < second.top || second.bottom < first.top) continue;
        if (turn(first.a,first.b,second.a)*turn(first.a,first.b,second.b)<=0 &&
            turn(second.a,second.b,first.a)*turn(second.a,second.b,first.b)<=0) return false;
      }
    }
    return true;
  }

  function flatten(points) {
    const samples = [];
    function subdivide(start,control,end,depth) {
      const chord = midpoint(start,end);
      const left = midpoint(start,control), right = midpoint(control,end);
      const middle = midpoint(left,right);
      if (depth>=6 || gap(chord,middle)<.06) {
        samples.push(start);
        return;
      }
      subdivide(start,left,middle,depth+1);
      subdivide(middle,right,end,depth+1);
    }
    points.forEach((p,i)=>subdivide(midpoint(points[loop(i-1)],p),p,midpoint(p,points[loop(i+1)]),0));
    return samples;
  }

  function area(points) {
    return points.reduce((sum,p,i)=>{
      const next=points[loop(i+1)];
      return sum+p.x*next.y-next.x*p.y;
    },0)/2;
  }

  function validOutline(points) {
    return simple(points) && simple(flatten(points));
  }

  function validDeformation(points,rest,initialArea) {
    if (area(points)*Math.sign(initialArea)<Math.abs(initialArea)*.24) return false;
    for (let i=0;i<points.length;i++) {
      const p=points[i], prev=points[loop(i-1)], next=points[loop(i+1)];
      const baseline=gap(rest[i],rest[loop(i+1)]);
      const edge=gap(p,next);
      if (edge < Math.min(1.1,baseline*.72) || edge > Math.max(12,baseline*2.6)) return false;
      const cosine=( (prev.x-p.x)*(next.x-p.x)+(prev.y-p.y)*(next.y-p.y) )/(gap(prev,p)*edge);
      const restPrev=rest[loop(i-1)],restNext=rest[loop(i+1)],r=rest[i];
      const restCosine=((restPrev.x-r.x)*(restNext.x-r.x)+(restPrev.y-r.y)*(restNext.y-r.y))/(gap(restPrev,r)*baseline);
      if (cosine>Math.max(.78,restCosine+.025)) return false;
    }
    return validOutline(points);
  }

  function constrainOutline(rest,current,target,initialArea) {
    const blend=(start,end,t)=>start.map((p,i)=>({x:p.x+(end[i].x-p.x)*t,y:p.y+(end[i].y-p.y)*t}));
    const travel=Math.max(...current.map((p,i)=>gap(p,target[i])));
    if (travel<.015) return current;
    // Walk the proposed motion so a fast reversal cannot jump across an invalid shape.
    const steps=Math.ceil(travel/4);
    let accepted=current;
    for (let step=1;step<=steps;step++) {
      const proposed=blend(current,target,step/steps);
      if (validDeformation(proposed,rest,initialArea)) {
        accepted=proposed;
        continue;
      }
      let low=0,high=1;
      for (let retry=0;retry<7;retry++) {
        const t=(low+high)/2;
        if (validDeformation(blend(accepted,proposed,t),rest,initialArea)) low=t;
        else high=t;
      }
      return blend(accepted,proposed,low);
    }
    return accepted;
  }

  const dots = Array.from({length: 5400}, (_, i) => {
    const random = (n) => (Math.sin(n * 127.1) * 43758.5453) % 1 + 1;
    return [(random(i+1)%1)*500-250, (random(i+6001)%1)*500-250, random(i+14999)%1];
  });

  function clay(ctx, points, color, material, shadow = false, surface) {
    const path = contour(points);
    ctx.save();
    const base = ctx.createLinearGradient(-100,-130,110,160);
    base.addColorStop(0, '#fff2e459');
    base.addColorStop(.48, '#ffffff00');
    base.addColorStop(1, '#62333e32');
    ctx.fillStyle = color;
    if (shadow) {
      ctx.shadowColor = '#7150442c';
      ctx.shadowBlur = 13;
      ctx.shadowOffsetY = 6;
    }
    ctx.fill(path);
    ctx.shadowColor = 'transparent';
    ctx.clip(path);
    ctx.fillStyle = base;
    ctx.fillRect(-300,-300,600,600);

    if (material === 'Marble' && surface) {
      ctx.save();
      ctx.rotate(surface.grainAngle);
      for (const [start,curve,width,light] of surface.veins) {
        ctx.beginPath();
        ctx.moveTo(start-150,-270);
        ctx.bezierCurveTo(start+curve,-120,start-curve,38,start+28,85);
        ctx.bezierCurveTo(start+curve*.7,135,start-curve*.45,205,start+74,270);
        ctx.filter='blur(4px)';
        ctx.strokeStyle=light?'#fff4de49':'#67365235';
        ctx.lineWidth=width;
        ctx.stroke();
      }
      ctx.restore();
    } else if (material === 'Marble') {
      ctx.save();
      ctx.rotate(-.46);
      ctx.filter = 'blur(4px)';
      for (const [x,bend,width,light] of [
        [-190,126,24,true],[-143,94,15,false],[-108,105,37,true],[-45,76,21,false],
        [-7,63,12,true],[36,41,46,true],[74,58,11,false],[126,41,30,true],[192,30,19,false],
      ]) {
        ctx.beginPath();
        ctx.moveTo(x-64,-270);
        ctx.bezierCurveTo(x+bend,-155,x-bend,17,x+12,80);
        ctx.bezierCurveTo(x+bend*.85,153,x-bend*.17,188,x+66,270);
        ctx.lineWidth = width;
        ctx.strokeStyle = light ? '#fff7de3b' : '#76485926';
        ctx.stroke();
      }
      ctx.restore();
    }
    const limit = {Classic:900, Grainy:4100, Speckled:740, Marble:300}[material];
    const radius = {Classic:.8, Grainy:1.45, Speckled:3.8, Marble:1}[material];
    ctx.save();
    if(surface) ctx.rotate(surface.grainAngle);
    for (let i=0; i<limit; i++) {
      const [x,y,variation] = dots[i];
      ctx.fillStyle = i%2 ? '#fff4d936' : material === 'Speckled' ? '#62454d57' : '#77534b26';
      ctx.beginPath();
      ctx.arc(x,y,.21+variation*radius,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
    if(surface) {
      for(const [x,y,r,angle] of surface.impressions) {
        ctx.save();
        ctx.translate(x,y);ctx.rotate(angle);
        ctx.beginPath();
        ctx.ellipse(0,0,r,r*.47,0,.18,Math.PI*.89);
        ctx.strokeStyle='#59393229';
        ctx.lineWidth=1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(0,.8,r,r*.47,0,Math.PI*1.12,Math.PI*1.85);
        ctx.strokeStyle='#fff5e457';
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  const ornament = {
    Leaf: ['M -19 3 Q -7 -17 20 -11 Q 17 12 -3 13 Q -13 12 -19 3Z','#8ba182'],
    Bow: ['M 0 -3 Q -22 -23 -22 -7 L -22 8 Q -20 18 0 3 Q 22 20 22 8 L 22 -8 Q 19 -21 0 -3Z','#d58caa'],
    Star: ['M 0 -22 Q 2 -22 6 -8 L 19 -7 Q 25 -7 19 -2 L 9 6 L 12 17 Q 13 24 7 19 L 0 14 L -10 20 Q -15 23 -13 16 L -10 6 L -20 -2 Q -25 -8 -17 -8 L -6 -9 L -2 -21Z','#e6bb62'],
    Heart: ['M 0 17 C -4 15 -22 2 -20 -7 C -19 -17 -9 -20 0 -10 C 8 -20 20 -17 20 -7 C 22 2 8 14 0 17Z','#d78289'],
  };

  function decorate(ctx, kind, attached = false) {
    ctx.save();
    if (attached) {
      ctx.shadowColor = '#57373324';
      ctx.shadowBlur = 2;
      ctx.shadowOffsetY = 1;
    }
    ctx.lineWidth = 1.1;
    ctx.strokeStyle = '#75494955';
    if (kind === 'Flower') {
      ctx.fillStyle = '#d39b90';
      for (let i=0;i<5;i++) {
        ctx.rotate(Math.PI*2/5);
        ctx.beginPath();
        ctx.ellipse(0,-10,6.8,11,0,0,Math.PI*2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = '#efe0a5';
      ctx.beginPath(); ctx.arc(0,0,6.3,0,Math.PI*2); ctx.fill(); ctx.stroke();
    } else if (kind === 'Bandage') {
      ctx.rotate(-.29);
      ctx.fillStyle = '#d89d80';
      ctx.beginPath(); ctx.roundRect(-23,-9,46,18,6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f1bdad';
      ctx.beginPath(); ctx.roundRect(-8,-7.5,16,15,3); ctx.fill();
      ctx.fillStyle = '#b97d68';
      for (const x of [-17,-12,12,17]) for (const y of [-3,3]) {
        ctx.beginPath(); ctx.arc(x,y,1,0,Math.PI*2); ctx.fill();
      }
    } else {
      const [d, color] = ornament[kind];
      const path = new Path2D(d);
      ctx.fillStyle = color;
      ctx.fill(path); ctx.stroke(path);
      if (kind === 'Leaf') ctx.stroke(new Path2D('M -14 7 Q -1 -1 14 -8 M -3 1 L -6 -5 M 3 -2 L 5 4'));
      if (kind === 'Bow') {
        ctx.fillStyle = '#edb2bd';
        ctx.beginPath(); ctx.roundRect(-5,-5,10,10,4); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function paintTalisman(canvas, model) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0,0,canvas.width,canvas.height);
    if (!model) return;
    const angle = model.angle * Math.PI/180;
    const size = model.size/100;
    // Retain the selected size. Only fit unusually wide contours to the square.
    const reach = Math.max(187,...model.points.map(({x,y})=>size*Math.max(
      Math.abs(x*model.flip*Math.cos(angle)-y*Math.sin(angle)),
      Math.abs(x*model.flip*Math.sin(angle)+y*Math.cos(angle))
    )));
    const unit = canvas.width*.466/reach;
    ctx.save();
    ctx.translate(canvas.width/2,canvas.height/2);
    ctx.scale(unit,unit);
    ctx.rotate(angle);
    ctx.scale(size*model.flip,size);
    clay(ctx,model.points,colors[model.color][1],model.material,false,model.surface);
    ctx.clip(contour(model.points));
    for (const ornament of model.pieces) {
      ctx.save();
      ctx.translate(ornament.x,ornament.y);
      ctx.rotate(ornament.angle*Math.PI/180);
      ctx.scale(ornament.size,ornament.size);
      decorate(ctx,ornament.kind,true);
      ctx.restore();
    }
    ctx.restore();
  }

  return {paintTalisman,flatten,area,validOutline,constrainOutline,colors, shapes, materials, decorations, outline, contour, decorate, clay, length, loop};
})();
