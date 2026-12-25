import React,{useEffect,useId,useRef} from 'react';
import {View,Platform,AppState} from 'react-native';
import Svg,{Defs,RadialGradient,LinearGradient,Stop,Path,Ellipse,G,ClipPath} from 'react-native-svg';
import {contour,bodies,spring} from '../motion/fluid';
import {useReducedMotion} from '../hooks/useReducedMotion';
import {jellyColors} from '../theme/tokens';

function update(ref,props){
  const node=ref.current;
  if(!node)return;
  if(Platform.OS==='web'){
    const element=node.elementRef?.current || node._touchableNode || node;
    if(element.setAttribute)Object.entries(props).forEach(([k,v])=>element.setAttribute(k,v));
    else node.setNativeProps?.(props);
  }else {
    if(props.transform){const numbers=props.transform.match(/-?[\d.]+/g).map(Number);props={...props,matrix:[1,0,0,1,numbers[0],numbers[1]]};delete props.transform;}
    node.setNativeProps?.(props);
  }
}
export default function FluidJelly({size=200,split=false,scene=false,state='idle',color='insights',look='center',coverEyes=false,showFace=true,onSettled,animate=true}){
  const reduced=useReducedMotion();
  const id=useId().replace(/[^a-zA-Z0-9]/g,'');
  const root=useRef(null),body=useRef(null),clip=useRef(null),faces=useRef([]),live=useRef({});
  const motion=useRef({p:split?1:0,v:0,t:0});
  const palette=jellyColors[color] || color || jellyColors.insights;
  useEffect(()=>{live.current={split,state,onSettled,animate};},[split,state,onSettled,animate]);
  useEffect(()=>{
    let frame,last=0,settled=false,active=true;

    let observer;
    if(Platform.OS==='web' && typeof IntersectionObserver!=='undefined' && root.current){
      observer=new IntersectionObserver(entries=>{active=entries[0].isIntersecting;last=0;});
      observer.observe(root.current);
    }
    const sub=AppState.addEventListener('change',s=>{active=s==='active';last=0;});
    function draw(now){
      const cfg=live.current,dt=last?Math.min((now-last)/1000,0.032):0.016;last=now;
      if(active){
        const m=motion.current,target=cfg.split?1:0;
        if(reduced){m.p=target;m.v=0;}else{
          [m.p,m.v]=spring(m.p,m.v,target,dt,38,10);
          if(cfg.animate)m.t+=dt;
        }
        const balls=bodies(m.p,m.t,cfg.state,Object.keys(jellyColors).indexOf(color));
        const path=contour(balls,320,260,size<100?7:4);
        update(body,{d:path});update(clip,{d:path});
        for(let i=0;i<5;i++){
          const b=balls[i],visible=i===0 || m.p>0.65;
          const x=m.p<0.65?160:b.x,y=m.p<0.65?132:b.y;
          update({current:faces.current[i]},{transform:'translate('+x+' '+y+')',opacity:visible?1:0});
        }
        if(Math.abs(m.p-target)<0.002 && Math.abs(m.v)<0.015){
          if(!settled){settled=true;cfg.onSettled?.();}
        }else settled=false;
      }
      if(!reduced)frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);sub.remove();observer?.disconnect();};
  },[reduced,color,size,split,state]);
  const initial=contour(bodies(split?1:0));
  const eyes=coverEyes?1.2:state==='disabled'?2:5;
  const gaze=look==='left'?-3:look==='right'?3:0;
  return <View ref={root} accessibilityRole="image" accessibilityLabel={'PAISA jelly, '+state} style={{width:size,height:size*260/320,opacity:state==='disabled'?0.5:1}}>
    <Svg width="100%" height="100%" viewBox={scene || split?"0 0 320 260":"50 20 220 220"}>
      <Defs>
        <LinearGradient id={id+'body'} x1="0%" y1="0%" x2="75%" y2="100%">
          <Stop offset="0" stopColor={palette.light}/><Stop offset=".42" stopColor={palette.base} stopOpacity=".87"/><Stop offset="1" stopColor={palette.deep}/>
        </LinearGradient>
        <RadialGradient id={id+'shine'} cx="30%" cy="18%" rx="65%" ry="75%">
          <Stop offset="0" stopColor="white" stopOpacity=".85"/><Stop offset=".28" stopColor="white" stopOpacity=".22"/><Stop offset=".7" stopColor="white" stopOpacity="0"/>
        </RadialGradient>
        <LinearGradient id={id+'spectrum'} x1="0%" y1="0%" x2="100%" y2="80%">
          {['ai','spend','save','plan','insights'].map((c,i)=><Stop key={c} offset={i/4} stopColor={jellyColors[c].base}/>)}
        </LinearGradient>
        {Object.keys(jellyColors).map((c,i)=><RadialGradient key={c} id={id+'tint'+i} gradientUnits="userSpaceOnUse" cx={bodies(1)[i].x} cy={bodies(1)[i].y} rx="47" ry="47"><Stop offset="0" stopColor={jellyColors[c].light}/><Stop offset=".65" stopColor={jellyColors[c].base}/><Stop offset="1" stopColor={jellyColors[c].base} stopOpacity="0"/></RadialGradient>)}
        <ClipPath id={id+'clip'}><Path ref={clip} d={initial}/></ClipPath>
      </Defs>
      <Ellipse cx="160" cy={split?242:218} rx={split?110:55} ry="7" fill={palette.deep} opacity=".08"/>
      <Path ref={body} d={initial} fill={'url(#'+id+(split?'spectrum':'body')+')'} stroke={palette.light} strokeWidth="1.3"/>
      <G clipPath={'url(#'+id+'clip)'}>
        {split && bodies(1).map((b,i)=><Ellipse key={i} cx={b.x} cy={b.y} rx="47" ry="47" fill={'url(#'+id+'tint'+i+')'}/>)}
        <Ellipse cx="144" cy="105" rx="127" ry="108" fill={'url(#'+id+'shine)'}/>
        <Path d="M91 111 C72 76 115 57 151 65" stroke="white" strokeWidth="5" strokeLinecap="round" opacity=".65" fill="none"/>
        <Path d="M113 178 C142 199 192 196 212 167" stroke={palette.light} strokeWidth="9" strokeLinecap="round" opacity=".27" fill="none"/>
        {bodies(1).map((b,i)=><G key={i}><Ellipse cx={b.x-9} cy={b.y-17} rx="13" ry="5" fill="white" opacity=".22"/></G>)}
      </G>
      {showFace && Array.from({length:5},(_,i)=><G key={i} ref={n=>faces.current[i]=n} transform={'translate('+ (split?bodies(1)[i].x:160)+' '+(split?bodies(1)[i].y:132)+')'} opacity={split||i===0?1:0}>
        <Ellipse cx={-10+gaze} cy="-3" rx="3.2" ry={eyes} fill="#182135"/>
        <Ellipse cx={10+gaze} cy="-3" rx="3.2" ry={eyes} fill="#182135"/>
        <Path d={state==='warning'?'M-5 13 Q0 8 5 13':'M-6 10 Q0 '+(state==='speaking'?24:17)+' 6 10'} fill="none" stroke="#182135" strokeWidth="2.3" strokeLinecap="round"/>
      </G>)}
    </Svg>
  </View>;
}

