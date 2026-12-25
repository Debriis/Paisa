const listeners=new Set();
export function signalJelly(id,state){listeners.forEach(fn=>fn(id,state));}
export function observeJelly(fn){listeners.add(fn);return()=>listeners.delete(fn);}
