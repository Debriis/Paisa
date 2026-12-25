import React,{useEffect,useState} from 'react';
import {observeJelly} from '../motion/events';
import {View} from 'react-native';
import FluidJelly from './FluidJelly';
export default function JellyMascot({size=160,color='insights',mood='idle',state,look,coverEyes,active,celebrate,floating=true,showFace=true,style}){
  const [event,setEvent]=useState(null);
  useEffect(()=>{let timer;const off=observeJelly((id,value)=>{if(id===color){setEvent(value);clearTimeout(timer);timer=setTimeout(()=>setEvent(null),1400);}});return()=>{off();clearTimeout(timer);};},[color]);
  const current=event ||state || (celebrate?'celebration':mood==='happy'?'success':active && mood==='idle'?'focus':mood);
  return <View style={style}><FluidJelly size={size} color={color} state={current} look={look} coverEyes={coverEyes} showFace={showFace} animate={floating}/></View>;
}
export {jellyColors} from '../theme/tokens';
