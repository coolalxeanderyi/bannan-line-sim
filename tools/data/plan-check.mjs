const d=await import('/home/user/bannan-line-sim/js/data.js'); const {plan}=await import('/home/user/bannan-line-sim/js/plan.js');
for(const s of d.STATIONS){ if(s.ty==='U')continue; try{ const P=plan(s);
 const bad=[]; for(const f of P.F){ const it=[...P.K.filter(k=>k.lo<=f.i&&k.hi>=f.i).map(k=>[k.x-k.hw,k.x+k.hw,k.a,k.b,k.t]),...P.V.filter(v=>f.i>=Math.min(...v.fs)&&f.i<=Math.max(...v.fs)).map(v=>[v.x-1,v.x+1,v.z-1,v.z+1,'lift'])];
  for(let i=0;i<it.length;i++){ const a=it[i]; if(!f.R.some(r=>a[0]>=r[0]-.01&&a[1]<=r[1]+.01&&a[2]>=r[2]-.01&&a[3]<=r[3]+.01)) { if(!(f.R.length>1)) bad.push(f.name+' 超出 '+a.map(v=>v.toFixed?.(1)??v)); } for(let j=0;j<i;j++){const b=it[j]; if(a[0]<b[1]&&a[1]>b[0]&&a[2]<b[3]&&a[3]>b[2]) bad.push(f.name+' 重疊 '+a[4]+b[4]);} } 
  for(const g of P.G) if(g.f===f.i) for(const a of it) if(a[3]>g.z-1.2&&a[2]<g.z+1.2&&a[1]>g.x0&&a[0]<g.x1) bad.push('閘門壓到'+a[4]); }
 console.log(s.code,s.ty,P.F.map(f=>f.k+f.y.toFixed(1)).join(','),'K',P.K.length,'V',P.V.length,'G',P.G.length,'E',P.E.map(e=>e.no||'·').join(' '),bad.join(' | ')); }catch(e){console.log(s.code,s.ty,'ERR',e.stack.split('\n').slice(0,3).join(' '))} }
