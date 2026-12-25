// An inverse-square implicit field. Marching triangles extracts its actual boundary.
export function contour(balls, width=320, height=260, step=5) {
  const nx=Math.ceil(width/step), ny=Math.ceil(height/step);
  const values=new Float32Array((nx+1)*(ny+1));
  for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
    let f=0;
    for(const b of balls){const dx=(x*step-b.x)/b.sx,dy=(y*step-b.y)/b.sy;f+=b.r*b.r/Math.max(1,dx*dx+dy*dy);}
    values[y*(nx+1)+x]=f;
  }
  const edges=[];
  function triangle(points, vals){
    const hits=[];
    for(let i=0;i<3;i++){const j=(i+1)%3;
      if((vals[i]>=1)!==(vals[j]>=1)){
        const t=(1-vals[i])/(vals[j]-vals[i]);
        hits.push([points[i][0]+(points[j][0]-points[i][0])*t,points[i][1]+(points[j][1]-points[i][1])*t]);
      }
    }
    if(hits.length===2)edges.push(hits);
  }
  for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
    const p=[[x*step,y*step],[(x+1)*step,y*step],[(x+1)*step,(y+1)*step],[x*step,(y+1)*step]];
    const k=y*(nx+1)+x,v=[values[k],values[k+1],values[k+nx+2],values[k+nx+1]];
    triangle([p[0],p[1],p[2]],[v[0],v[1],v[2]]);
    triangle([p[0],p[2],p[3]],[v[0],v[2],v[3]]);
  }
  const key=p=>p.map(n=>n.toFixed(2)).join(',');
  const links=new Map();
  edges.forEach((edge,i)=>edge.forEach(p=>{const k=key(p);if(!links.has(k))links.set(k,[]);links.get(k).push(i);}));
  const used=new Set();let path='';
  edges.forEach((edge,i)=>{
    if(used.has(i))return;
    used.add(i);let end=edge[1];
    path+='M'+edge[0].map(n=>n.toFixed(2)).join(',')+'L'+end.map(n=>n.toFixed(2)).join(',');
    for(let count=0;count<edges.length;count++){
      const next=(links.get(key(end)) || []).find(n=>!used.has(n));
      if(next===undefined)break;
      used.add(next);const e=edges[next];end=key(e[0])===key(end)?e[1]:e[0];
      path+='L'+end.map(n=>n.toFixed(2)).join(',');
    }
    path+='Z';
  });
  return path;
}
export function spring(value,velocity,target,dt,stiffness=95,damping=15){
  velocity+=(stiffness*(target-value)-damping*velocity)*dt;
  return [value+velocity*dt,velocity];
}
export function bodies(progress,time=0,state='idle',seed=0){
  const split=Math.max(0,progress);
  const anticipation=Math.sin(Math.min(1,split/0.16)*Math.PI)*0.12;
  return Array.from({length:5},(_,i)=>{
    const a=-Math.PI/2+i*Math.PI*2/5;
    const travel=Math.max(0,(split-0.12)/0.88);
    const lively=['listening','speaking','celebration','success','pressed'].includes(state);
    const wave=Math.sin(time*(lively?5:1.15)+i*1.8+seed);
    const radius=27+(1-travel)*7;
    return {x:160+Math.cos(a)*(travel*99+(1-travel)*(9+3*Math.sin(time+i)))+wave*(lively?2.5:0.7),
      y:130+Math.sin(a)*(travel*89+(1-travel)*10)+Math.sin(time*1.3+i)*1.8,
      r:radius,sx:1-anticipation+(state==="pressed"?-0.15:state==="hover"?0.08:0)+0.065*wave,sy:1+anticipation+(state==="pressed"?0.16:0)+0.065*Math.sin(time*1.4+i+seed)};
  });
}
