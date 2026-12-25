import React,{useEffect,useRef} from 'react';
import {View,Text,useWindowDimensions} from 'react-native';
import FluidJelly from './FluidJelly';
import {useTheme} from '../theme/ThemeContext';
import {Button} from './ui';
export default function JellyTransformation({visible,onDone,reverse=false}){
 const {theme}=useTheme(),{width}=useWindowDimensions();
 const ready=useRef(false),callback=useRef(onDone);
 useEffect(()=>{callback.current=onDone;},[onDone]);
 useEffect(()=>{ready.current=false;},[visible,reverse]);
 if(!visible)return null;
 return <View style={{position:'absolute',inset:0,zIndex:999,backgroundColor:theme.bg,alignItems:'center',justifyContent:'center',gap:24}}>
   <Sequence reverse={reverse} size={Math.min(width-32,560)} onDone={()=>{if(!ready.current){ready.current=true;callback.current?.();}}}/>
   <Text style={{color:theme.text,fontSize:18,fontWeight:'600'}}>{reverse?'All together again.':'A little help for every money decision.'}</Text>
   <Button title="Continue" variant="ghost" onPress={()=>callback.current?.()}/>
 </View>;
}
function Sequence({reverse,size,onDone}){
 const [split,setSplit]=React.useState(reverse);
 useEffect(()=>{const timer=setTimeout(()=>setSplit(!reverse),120);return()=>clearTimeout(timer);},[reverse]);
 return <FluidJelly scene size={size} split={split} state="transition" onSettled={()=>{if(split!==reverse)onDone();}}/>;
}
