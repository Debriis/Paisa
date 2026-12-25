const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const context={};vm.createContext(context);
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/motion/fluid.js'),'utf8').replace(/export /g,''),context);
test('fluid splits one boundary into five separate closed boundaries',()=>{
 for(const [p,count] of [[0,1],[0.4,1],[1,5]]){
  const d=context.contour(context.bodies(p));assert.equal(d.split('M').length-1,count);assert.equal(d.split('Z').length-1,count);assert.ok(!d.includes('NaN'));
 }
});
test('spring settles and can reverse before completing',()=>{
 let p=0,v=0;
 for(let i=0;i<150;i++)[p,v]=context.spring(p,v,1,1/60,38,10);
 assert.ok(Math.abs(p-1)<0.002);
 for(let i=0;i<150;i++)[p,v]=context.spring(p,v,0,1/60,38,10);
 assert.ok(Math.abs(p)<0.002);
});
