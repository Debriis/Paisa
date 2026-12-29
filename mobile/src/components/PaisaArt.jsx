import React, { useId } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Path, Rect, Circle, Ellipse, G } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

export function Sky() {
  const { mode } = useTheme();
  const id = 'sky' + useId().replace(/[^a-z0-9]/gi, '');
  return <Svg pointerEvents="none" style={{ position: 'absolute', inset: 0 }} width="100%" height="100%">
    <Defs>
      <LinearGradient id={id} x2="0.3" y2="1">
        <Stop stopColor={mode === 'dark' ? '#182e50' : '#c8e8ff'}/>
        <Stop offset="0.45" stopColor={mode === 'dark' ? '#1c3458' : '#e0f6ff'}/>
        <Stop offset="1" stopColor={mode === 'dark' ? '#131a30' : '#f0f3ff'}/>
      </LinearGradient>
      <RadialGradient id={id+'mint'} cx="0.96" cy="0.18" r="0.73">
        <Stop stopColor={mode === 'dark' ? '#21636d' : '#a3f3d9'} stopOpacity="0.68"/>
        <Stop offset="1" stopColor="#a3f3d9" stopOpacity="0"/>
      </RadialGradient>
    </Defs>
    <Rect width="100%" height="100%" fill={`url(#${id})`}/>
    <Rect width="100%" height="100%" fill={`url(#${id}mint)`}/>
    <Ellipse cx="86%" cy="0" rx="60%" ry="24%" fill="#fff" opacity="0.19"/>
  </Svg>;
}

export function Wordmark() {
  const { theme } = useTheme();
  return <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    <Text style={{ fontSize: 27, fontWeight: '900', letterSpacing: -1.2, color: theme.text }}>PAISA</Text>
    <Svg width="16" height="22" style={{ alignSelf: 'flex-start' }}>
      <Path fill="#36b7b5" d="M8 0Q9 7 16 8Q9 9 8 16Q7 9 0 8Q7 7 8 0"/>
    </Svg>
  </View>;
}

const paths = {
  Home: 'M3 11L12 3L21 11V21H15V14H9V21H3Z',
  Insights: 'M4 20V12H7V20ZM10.5 20V4H13.5V20ZM17 20V8H20V20Z',
  Plan: 'M12 2L15 9L22 10L17 15L18 22L12 18.5L6 22L7 15L2 10L9 9Z',
  mic: 'M8 6A4 4 0 0 1 16 6V12A4 4 0 0 1 8 12Z M4 11V12A8 8 0 0 0 20 12V11 M12 20V23 M9 23H15',
  stop: 'M6 6H18V18H6Z',
};

export function SymbolIcon({ name, color, size = 23, active }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d={paths[name]} fill={active || name === 'stop' ? color : 'none'} stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"/>
  </Svg>;
}

export function Mic({ onPress, size = 62, recording, disabled }) {
  return <Pressable disabled={disabled} onPress={onPress} accessibilityRole="button"
    accessibilityLabel={recording ? 'Stop recording' : 'Talk to PAISA'}
    style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', opacity: disabled ? .55 : 1, borderRadius: size, shadowColor: '#498bd9', shadowOpacity: .28, shadowRadius: 12, shadowOffset: { width: 0, height: 5 } }}>
    <Svg style={{ position: 'absolute' }} width={size} height={size} viewBox="0 0 64 64">
      <Defs><LinearGradient id="sound" x2="0.2" y2="1">
        <Stop stopColor="#85c5ff"/><Stop offset="0.55" stopColor="#3873d7"/><Stop offset="1" stopColor="#51ddc0"/>
      </LinearGradient></Defs>
      <Circle cx="32" cy="32" r="30.5" fill="url(#sound)" stroke="#eaffff" strokeWidth="3"/>
    </Svg>
    <View style={{ position: "relative", zIndex: 1 }}><SymbolIcon name={recording ? 'stop' : 'mic'} size={size * .45} color="white"/></View>
  </Pressable>;
}

const shades = ['#5e9df5','#46cfb7','#96a1f5','#69d69c'];
export function GlassJar({ size, level, tint = 0, main = false }) {
  const id = "jar" + useId().replace(/[^a-z0-9]/gi, '');
  const count = Math.round(Math.max(0, Math.min(1, level)) * (main ? 25 : 12));
  const cols = main ? 5 : 4;
  const radius = main ? 10 : 12;
  return <Svg width={size} height={size * 1.18} viewBox="0 0 128 151">
    <Defs>
      <LinearGradient id={id+'glass'} x2="1" y2="0">
        <Stop stopColor="#b7d5f3"/><Stop offset="0.13" stopColor="#fff" stopOpacity="0.95"/>
        <Stop offset="0.5" stopColor="#fff" stopOpacity="0.22"/><Stop offset="0.91" stopColor="#fff" stopOpacity="0.82"/>
        <Stop offset="1" stopColor="#a4c4e6"/>
      </LinearGradient>
      {shades.map((color,i) => <RadialGradient key={i} id={id+i} cx="0.35" cy="0.28" r="0.75">
        <Stop stopColor="#ebffff"/><Stop offset="0.5" stopColor={color}/><Stop offset="1" stopColor={color} stopOpacity="0.77"/>
      </RadialGradient>)}
      <LinearGradient id={id+'cap'} x2="0" y2="1">
        <Stop stopColor="#ffe6c2"/><Stop offset="1" stopColor="#dfb48a"/>
      </LinearGradient>
    </Defs>
    <Ellipse cx="64" cy="145" rx="55" ry="5" fill="#487ac7" opacity="0.12"/>
    <Path d="M25 19H103C103 34 121 32 121 55V119Q121 144 97 144H31Q7 144 7 119V55C7 32 25 34 25 19Z" fill={`url(#${id}glass)`} stroke="#a7bfd9" strokeWidth="2.5"/>
    {Array.from({length: count}, (_,i) => {
      const x = 64 + (i%cols - (cols-1)/2)*(radius*2) + (Math.floor(i/cols)%2 ? 2 : -2);
      const y = 137 - radius - Math.floor(i/cols)*radius*1.78 - i%3;
      return <G key={i}><Circle cx={x} cy={y} r={radius} fill={`url(#${id}${main ? (i*3+Math.floor(i/4))%4 : tint%4})`} stroke="#fff" strokeOpacity="0.45"/>
        <Ellipse cx={x-radius*.34} cy={y-radius*.38} rx={radius*.22} ry={radius*.14} fill="#fff" opacity="0.86"/>
      </G>;
    })}
    <Path d="M17 67V55Q17 43 30 37M110 62V103" stroke="#fff" strokeWidth="5" opacity="0.8" strokeLinecap="round" fill="none"/>
    <Rect x="21" y="5" width="86" height="18" rx="6" fill={`url(#${id}cap)`}/>
    <Path d="M25 24H103" stroke="#9bb5d3" strokeWidth="3" strokeLinecap="round"/>
  </Svg>;
}
