
window.KeepsakeHug = (() => {
  const {flatten,clay,colors,paintTalisman}=ClayArt;

  function layout(model,size) {
    const angle=model.angle*Math.PI/180;
    const factor=model.size/100;
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const orient=({x,y})=>({x:(x*model.flip*cos-y*sin)*factor,y:(x*model.flip*sin+y*cos)*factor});
    const reach=Math.max(187,...model.points.map(orient).map(({x,y})=>Math.max(Math.abs(x),Math.abs(y))));
    const unit=size*.466/reach, center=size/2;
    const points=flatten(model.points).map(orient).map(({x,y})=>({x:center+x*unit,y:center+y*unit}));
    const left=Math.min(...points.map(p=>p.x)),right=Math.max(...points.map(p=>p.x));
    const top=Math.min(...points.map(p=>p.y)),bottom=Math.max(...points.map(p=>p.y));
    const width=(right-left)*.58,height=width*218/400;
    const envelope={x:(left+right)/2,y:top+(bottom-top)*.84,width,height,angle:-7*Math.PI/180};
    const eCos=Math.cos(envelope.angle),eSin=Math.sin(envelope.angle);
    // The center straddles the tilted side edge, so the palm rests over the
    // envelope face and also peeks out past the edge.
    const palms=[-1,1].map(side=>{
      const x=side*width*.492,y=height*.095;
      const palmAngle=envelope.angle+side*18*Math.PI/180;
      const xRadius=width*.085,yRadius=height*.19;
      const palmX=envelope.x+x*eCos-y*eSin,palmY=envelope.y+x*eSin+y*eCos;
      return Array.from({length:96},(_,i)=>{
        const t=i*Math.PI/48;
        const a=Math.cos(t)*xRadius,b=Math.sin(t)*yRadius;
        return {x:palmX+a*Math.cos(palmAngle)-b*Math.sin(palmAngle),y:palmY+a*Math.sin(palmAngle)+b*Math.cos(palmAngle)};
      });
    });
    return {angle,factor,cos,sin,unit,center,envelope,palms};
  }

  function paint(figure,model,colour,paintSealed) {
    const body=figure.querySelector('.keepsake-clay');
    const letter=figure.querySelector('.keepsake-envelope');
    const layers=[...figure.querySelectorAll('.keepsake-palm')];
    for(const layer of [letter,...layers]) layer.getContext('2d').clearRect(0,0,layer.width,layer.height);
    paintTalisman(body,model);
    if(!model)return;
    const {angle,factor,cos,sin,unit,center,envelope,palms}=layout(model,body.width);
    const envelopeArt=document.createElement('canvas');
    envelopeArt.width=640;
    envelopeArt.height=350;
    paintSealed(envelopeArt,colour);
    const pen=letter.getContext('2d');
    pen.save();
    pen.translate(envelope.x,envelope.y);
    pen.rotate(envelope.angle);
    pen.drawImage(envelopeArt,-envelope.width/2,-envelope.height/2,envelope.width,envelope.height);
    pen.restore();
    layers.forEach((layer,index)=>{
      const ctx=layer.getContext('2d');
      // Paint in the same clay coordinates as the body so material and grain match.
      ctx.save();
      ctx.translate(center,center);
      ctx.scale(unit,unit);
      ctx.rotate(angle);
      ctx.scale(factor*model.flip,factor);
      const local=palms[index].map(p=>{
        const x=(p.x-center)/(unit*factor),y=(p.y-center)/(unit*factor);
        return {x:(x*cos+y*sin)*model.flip,y:y*cos-x*sin};
      });
      clay(ctx,local,colors[model.color][1],model.material,false,model.surface);
      ctx.restore();
    });
  }
  return {layout,paint};
})();
