import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    const query=typeof window!=='undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const change=()=>setReduced(!!query.matches);
    if(query){change();query.addEventListener('change',change);}

    AccessibilityInfo.isReduceMotionEnabled?.().then(v => { if (active) setReduced(!!v); }).catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', v => setReduced(!!v));
    return () => { active = false; sub?.remove?.(); if(query)query.removeEventListener("change",change); };
  }, []);
  return reduced;
}