import React, { useEffect, useId, useMemo, useState } from 'react';
import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import cards from '../../assets/buglu/cards.json';
import { useReducedMotion } from '../hooks/useReducedMotion';

// Body and faces from the original mascot-kit SVG cards. Scope IDs for screens
// with more than one instance so their fills never reference another mascot.
function cardMarkup(face, prefix) {
  const body = cards.body.replace(/id="([^"]+)"/g, (_, id) => `id="${prefix}${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${prefix}${id})`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 390">${body}<g fill="none" stroke="#405ca3" color="#405ca3" stroke-width="13" stroke-linecap="round" stroke-linejoin="round">${cards.faces[face]}</g></svg>`;
}

export default function Buglu({ size = 140, state = 'idle' }) {
  const reduced = useReducedMotion();
  const prefix = 'buglu' + useId().replace(/\W/g, '');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduced || state === 'closed') return;
    const timer = setInterval(() => setTick(n => (n + 1) % 36), state === 'speaking' ? 175 : 200);
    return () => clearInterval(timer);
  }, [reduced, state]);
  const blink = !reduced && tick === 22;
  let face = 'smile';
  if (state === 'speaking') face = reduced || tick % 3 !== 1 ? 'talking' : 'smile';
  else if (state === 'closed' || blink) face = 'blink';
  else if (state === 'thinking') face = 'look-up';
  else if (state === 'listening') face = 'neutral';
  else if (state === 'happy') face = 'happy';
  const xml = useMemo(() => cardMarkup(face, prefix), [face, prefix]);
  return <View style={{ width: size, height: size * .78 }} accessible={false}>
    <SvgXml xml={xml} width="100%" height="100%"/>
  </View>;
}
