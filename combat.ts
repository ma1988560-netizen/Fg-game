import { GameEngine } from '../src/game/engine';
import { CREWS, INITIAL_PROFILE } from '../src/game/data';
import { applyResult, loadProfile, saveProfile } from '../src/game/storage';
import * as THREE from 'three';

// The harness uses the actual engine. Fixed time steps make combat results repeatable.
// It never changes enemy health, shot damage, scores, or mission-completion criteria.
const checks: {name: string; passed: boolean; detail?: unknown}[] = [];
const check = (name: string, condition: boolean, detail?: unknown) => {
  checks.push({name, passed: condition, detail});
  if (!condition) throw new Error(name + ': ' + JSON.stringify(detail));
};
const results: any[] = [];
let engine: GameEngine;
try {
 engine = new GameEngine(document.querySelector('#world')!, {...INITIAL_PROFILE.settings,volume:0,quality:'low'}, {
  onReady() {}, onHUD() {}, onComplete(result) {results.push(result);}, onError(message) {throw new Error(message);}
 });
 const e = engine as any;
 cancelAnimationFrame(e.frame); clearTimeout(e.loopTimer); clearTimeout(e.readyTimer);
 e.requestPointerLock = () => {};
 const step=(seconds: number) => {for(let t=0;t<seconds;t+=.05){e.updateGame(.05);e.camera.updateMatrixWorld();}};
 for (const engineer of CREWS) {
  engine.start('story',engineer.id,'auto');
  const before = engine.camera.position.clone(); e.keys.add('KeyW'); step(.5);e.keys.clear();
  check(`${engineer.name}: forward movement`,engine.camera.position.z < before.z-1);
  engine.jump();step(.2);check(`${engineer.name}: jump`,engine.camera.position.y>before.y+.5);
  step(1);e.firing=true;step(.5);e.firing=false;
  check(`${engineer.name}: firearm consumes ammo`,e.hud.ammo<32&&e.hud.shots>0,e.hud.ammo);
  engine.reload();step(2);check(`${engineer.name}: reload completes`,e.hud.ammo===32&&!e.hud.reloading);
  e.hud.health = Math.round(engineer.health*.6);e.hud.shield=10;
  engine.ability();check(`${engineer.name}: ability cooldown`,e.hud.abilityCooldown>0);
  if(engineer.id==='aerostat')check('Aerostat restores shield',e.hud.shield===75);
  if(engineer.id==='mistwright')check('Mistwright restores health',e.hud.health===engineer.health);
  if(engineer.id==='rigger')check('Rigger reloads and evades',e.hud.ammo===32&&e.invincible>0);
  const cooldown=e.hud.abilityCooldown;engine.ability();check(`${engineer.name}: prevents ability spam`,e.hud.abilityCooldown===cooldown);
  engine.grenade();check(`${engineer.name}: grenade projectile`,e.projectiles.some((p:any)=>p.grenade));
  engine.pause();const time=e.hud.time;check(`${engineer.name}: pause`,e.hud.phase==='paused');
  engine.resume();check(`${engineer.name}: resume`,e.hud.phase==='playing'&&e.hud.time===time);
  engine.returnToYard();check(`${engineer.name}: cleanup`,e.enemies.length===0&&e.projectiles.length===0&&e.hud.phase==='menu');
 }
 // Bot input policy: aim at the live actor's glowing eye, fire, move when occluded.
 for (const mode of ['story','strike','windtrials'] as const) {
  engine.start(mode,'mistwright','handcannon');
  let ticks=0, previousKills=0, stagnant=0;
  while (e.hud.phase==='playing' && ticks<8000) {
   e.camera.updateMatrixWorld();
   if(e.enemies.length) {
    const target=[...e.enemies].sort((a:any,b:any)=>a.mesh.position.distanceTo(e.camera.position)-b.mesh.position.distanceTo(e.camera.position))[0];
    const aim=target.mesh.position.clone().add(new THREE.Vector3(0,target.boss?4.841:2.06,0));
    const delta=aim.clone().sub(e.camera.position);
    e.yaw=Math.atan2(-delta.x,-delta.z);e.pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z));
    e.camera.rotation.set(e.pitch,e.yaw,0);e.camera.updateMatrixWorld();e.firing=true;
    const distance=e.camera.position.distanceTo(aim);
    e.keys.clear();
    if(stagnant>100)e.keys.add(ticks%200<100?'KeyD':'KeyA');
    if(distance>27)e.keys.add('KeyW');
    if(distance<9)e.keys.add('KeyS');
    if(e.hud.health<e.hud.maxHealth*.65||e.hud.shield<15)engine.ability();
    if(target.boss && e.hud.superCharge>=100)engine.superAbility();
    if(distance<24&&ticks%24===0)engine.grenade();
   } else {e.firing=false;e.keys.clear();}
   e.updateGame(.05);ticks++;
   if(previousKills===e.hud.kills)stagnant++;else{previousKills=e.hud.kills;stagnant=0;}
  }
  check(`${mode}: mission reaches victory`,e.hud.phase==='won',{phase:e.hud.phase,kills:e.hud.kills,wave:e.hud.wave,health:e.hud.health,time:e.hud.time,ammo:e.hud.ammo,shots:e.hud.shots,hits:e.hud.hits,enemies:e.enemies.map((n:any)=>({hp:n.hp,pos:n.mesh.position.toArray()}))});
  check(`${mode}: reward and score`,results.at(-1).reward.length>0&&results.at(-1).score>0&&results.at(-1).spoolTokens>0,results.at(-1));
  check(`${mode}: precision shooting connects`,e.hud.hits>0&&e.hud.hits<=e.hud.shots);
  engine.returnToYard();
 }
 let profile=structuredClone(INITIAL_PROFILE);
 for(const result of results)profile=applyResult(profile,result);
 saveProfile(profile);const restored=loadProfile();
 check('All mission rewards persist',restored.completedModes.length===3&&restored.unlocked.includes('cloudwright-seal'),restored);
 localStorage.setItem('nimbus-engineer-v1','{broken');check('Corrupt save recovers safely',loadProfile().engineer==='rigger');
 localStorage.removeItem('nimbus-engineer-v1');
 engine.start('story','rigger','auto');e.invincible=0;e.damagePlayer(999);
 check('Engineer death reaches retry screen',e.hud.phase==='lost');
 engine.start('story','aerostat','scout');check('Retry fully restores player',e.hud.phase==='playing'&&e.hud.health===140&&e.hud.kills===0&&e.hud.magazine===18);
 engine.returnToYard();
} catch (error) {
 checks.push({name:'Harness completed without exceptions',passed:false,detail:String(error)});
} finally {
 if(engine!)engine.dispose();
 const report={passed:checks.every(c=>c.passed),checks,results};
 (window as any).__COMBAT_REPORT__=report;
 document.querySelector('#status')!.textContent=JSON.stringify(report,null,2);
}

