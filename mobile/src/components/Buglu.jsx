import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import Svg, { Defs, Path, Ellipse, LinearGradient, RadialGradient, Stop } from 'react-native-svg';
import { useReducedMotion } from '../hooks/useReducedMotion';

export default function Buglu({ size = 140, state = 'idle' }) {
  const reduced = useReducedMotion();
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const timer = setInterval(() => setFrame(n => (n + 1) % 24), state === 'speaking' ? 180 : 240);
    return () => clearInterval(timer);
  }, [state, reduced]);
  const closed = state === 'closed' || frame === 19;
  const looking = state === 'thinking' ? 7 : state === 'listening' ? -4 : 0;
  return (
    <View style={{ width: size, height: size * 0.8 }}>
      <Svg viewBox="0 0 240 192" width="100%" height="100%">
        <Defs>
          <LinearGradient id="skin" x1="0" y1="0" x2="0.15" y2="1">
            <Stop offset="0" stopColor="#f1fffe"/><Stop offset="0.33" stopColor="#c7cbff"/>
            <Stop offset="0.68" stopColor="#6994f5"/><Stop offset="1" stopColor="#87f6e5"/>
          </LinearGradient>
          <RadialGradient id="light" cx="0.33" cy="0.15" r="0.65">
            <Stop stopColor="#fff" stopOpacity="0.8"/><Stop offset="1" stopColor="#fff" stopOpacity="0"/>
          </RadialGradient>
          <LinearGradient id="horn" x2="0.4" y2="1">
            <Stop stopColor="#fffadd"/><Stop offset="0.5" stopColor="#a8f8e9"/><Stop offset="1" stopColor="#c0a8f3"/>
          </LinearGradient>
        </Defs>
        <Ellipse cx="120" cy="176" rx="94" ry="7" fill="#527bcc" opacity="0.14"/>
        <Path d="M10 127C10 63 56 27 120 27S230 63 230 127Q230 176 120 176T10 127Z" fill="url(#skin)"/>
        <Path d="M10 127C10 63 56 27 120 27S230 63 230 127Q230 176 120 176T10 127Z" fill="url(#light)"/>
        <Path d="M103 29L116 6Q120 0 124 6L138 30Q120 38 103 29Z" fill="url(#horn)"/>
        <Ellipse cx="62" cy="59" rx="18" ry="5" transform="rotate(-32 62 59)" fill="#fff" opacity="0.6"/>
        {[91,149].map(x => closed || state === 'happy'
          ? <Path key={x} d={`M${x-9} 84q9 ${closed ? 7 : -13} 18 0`} stroke="#324b87" strokeWidth="6" strokeLinecap="round" fill="none"/>
          : <Ellipse key={x} cx={x+looking} cy={state === 'thinking' ? 77 : 83} rx="5.8" ry="9" fill="#324b87"/>)}
        {state === 'speaking' && frame % 2 === 0
          ? <Path d="M112 102L119 91Q120 89 122 92L129 103Q130 106 126 106H114Q110 106 112 102Z" fill="none" stroke="#324b87" strokeWidth="5" strokeLinejoin="round"/>
          : <Path d={state === 'thinking' ? 'M114 100h12' : 'M111 98Q120 110 129 98'} stroke="#324b87" strokeWidth="5" strokeLinecap="round" fill="none"/>}
      </Svg>
    </View>
  );
}
