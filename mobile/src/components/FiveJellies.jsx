import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import JellyMascot from './JellyMascot';
import FluidJelly from './FluidJelly';
import {JELLIES} from '../theme/jellies';
import {useTheme} from '../theme/ThemeContext';
import {Button} from './ui';
export default function FiveJellies({onSelect,activeId,compact=false}){
 const {theme}=useTheme();
 const [interaction,setInteraction]=useState({}),[together,setTogether]=useState(false);
 return <View style={{marginVertical:16}}>
   <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
     <Text style={{color:theme.muted,fontSize:13}}>Your money, in good company</Text>
     <Button title={together?'Spread out':'Bring together'} variant="ghost" onPress={()=>setTogether(v=>!v)}/>
   </View>
   <View style={{alignItems:'center'}}><FluidJelly scene size={compact?230:320} split={!together} state={Object.keys(interaction).length?'focus':'idle'}/></View>
   <View style={{flexDirection:'row',justifyContent:'space-between',gap:4}}>
     {JELLIES.map(j=><Pressable key={j.id} accessibilityRole="button" accessibilityLabel={j.title} accessibilityState={{selected:activeId===j.id}}
       onHoverIn={()=>setInteraction({[j.id]:'hover'})} onHoverOut={()=>setInteraction({})}
       onFocus={()=>setInteraction({[j.id]:'focus'})} onBlur={()=>setInteraction({})}
       onPressIn={()=>setInteraction({[j.id]:'pressed'})} onPressOut={()=>setInteraction({})}
       onPress={()=>onSelect?.(j)} style={{flex:1,alignItems:'center',paddingVertical:12,borderRadius:18,backgroundColor:interaction[j.id]?theme.primarySoft:'transparent'}}>
       <JellyMascot size={compact?44:58} color={j.color} state={interaction[j.id] || 'idle'}/>
       <Text style={{color:theme.text,fontSize:12,fontWeight:'700',marginTop:6}}>{j.name}</Text>
     </Pressable>)}
   </View>
 </View>;
}
