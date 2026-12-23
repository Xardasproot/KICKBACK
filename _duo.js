// temporär: Host und Gast in einem Tab
window.sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
window.setup=async()=>{
  const f=document.createElement('iframe'); f.src='/?debug'; f.style.cssText='position:fixed;right:0;bottom:0;width:50%;height:50%;z-index:99999;border:2px solid red'; document.body.append(f);
  await new Promise(r=>f.onload=r); for(let i=0;i<60&&!(f.contentWindow.FPS&&f.contentWindow.FPS.debug&&f.contentWindow.FPS.debug.menu);i++) await sleep(250);
  window.H=FPS.debug; window.G=f.contentWindow.FPS.debug; window.GW=f.contentWindow; window.log={guest:{},host:{},hits:[]};
  const o=G.net.onEvent; G.net.onEvent=(id,m)=>{ const k=(FPS.isBot(id)?'bot:':'host:')+m.e; log.guest[k]=(log.guest[k]||0)+1; if(m.e==='hit'&&m.to===G.net.peer.id) log.hits.push([id,m.w,Math.round(m.d)]); return o(id,m); };
  const p=H.net.onGuest; H.net.onGuest=(id,m)=>{ log.host[m.e]=(log.host[m.e]||0)+1; return p(id,m); };
  await H.menu.choose('host'); const gd=GW.document; gd.getElementById('room-code').value=H.menu.session.room; await G.menu.choose('join'); await sleep(1000);
  H.paused=G.paused=true; return [H.net.count,G.net.count];
};
window.near=(D,team,r=14)=>{ const me=D.net.peer.id; const b=H.bots.list.filter(b=>!(b.dead>0)&&!b.ride&&(!H.match.teams||H.match.teamOf(b.id)!==H.match.teamOf(me))); if(!b.length||D.match.dead>0) return null; const p=b[0].player.position; D.player.position.set(p.x+r,p.y+0.5,p.z); return b[0]; };
window.duo=async(mode,map,bots,secs,{fight=true,wall=20000,each}={})=>{
  FPS.selftest.errors.length=0; GW.FPS.selftest.errors.length=0; log.guest={};log.host={};log.hits=[];
  if(H.match.mode){ document.getElementById('lobby-stop').click(); await sleep(300);} 
  H.net.gameMode=mode; H.menu.pickMap(map,false); H.bots.setup(bots,'normal'); H.net.rules=''; await sleep(300);
  for(let i=0;i<40&&(G.net.map!==map||G.net.gameMode!==mode);i++) await sleep(200);
  document.getElementById('lobby-start').click(); await sleep(500);
  document.getElementById('start').click(); GW.document.getElementById('start').click();
  const t0=performance.now(); let gd=0,was=0; const me=G.net.peer.id; let drift=0;
  try { for(let t=0;t<secs&&H.match.mode&&performance.now()-t0<wall;t+=0.1){
    if(fight&&!(G.match.dead>0)&&!G.vehicles.mine){
      if(Math.round(t*10)%60===0) near(G,0,9);
      let best=null,ld=60; for(const [id,r] of G.net.remotes){ if(r.target.y<-50||(G.match.teams&&G.match.teamOf(id)===G.match.teamOf(me))) continue; const dd=r.group.position.distanceTo(G.player.position); if(dd<ld){ld=dd;best=r;} }
      if(best){ const p=G.player,a=best.group.position; const dx=a.x-p.position.x,dz=a.z-p.position.z,dy=a.y+1.1-(p.position.y+p.eye); p.yaw=Math.atan2(-dx,-dz); p.pitch=Math.atan2(dy,Math.hypot(dx,dz)); G.input.fire=G.input.firePressed=(Math.round(t*10)%3!==0); G.input.aim=true; } else G.input.fire=false; }
    H.step(6); G.step(6); G.input.firePressed=false; if(each) await each(t); await sleep(4);
    if(G.match.dead>0&&!was) gd++; was=G.match.dead>0;
    if(was&&!G.match.byRounds) G.match.dead=Math.min(G.match.dead,0.05);
  } } catch(e){ FPS.selftest.errors.push('THROW '+String(e.stack).slice(0,400)); }
  G.input.fire=G.input.aim=false;
  return {mode,map,since:[H.match.since,G.match.since].map(Math.round),over:!H.match.mode,gDeaths:gd,gKills:G.match.stats.kills,botKD:H.bots.list.map(b=>b.kills+'/'+b.deaths).join(' '),hits:log.hits.length,why:[...new Set(log.hits.map(h=>h[1]))],host:log.host,guest:log.guest,left:[...G.net.remotes.keys()].filter(FPS.isBot).length,text:[H.match.status.textContent.slice(0,160),G.match.status.textContent.slice(0,160)],err:[...FPS.selftest.errors.slice(0,3),'|',...GW.FPS.selftest.errors.slice(0,3)]};
};
