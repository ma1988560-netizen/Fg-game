import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { CrosshairIcon, DiamondIcon, LightningIcon, PauseIcon, ArrowUpIcon, HandFistIcon } from '@phosphor-icons/react';
import { SailMark, ClassMark, WeaponArt } from './Emblems';
import { CREWS, MISSIONS, WEAPONS } from '../game/data';
import type { HUDState, EngineerClass, ModeId } from '../game/types';
import type { GameEngine } from '../game/engine';

export const formatTime = (time: number) => `${Math.floor(Math.max(0, time) / 60).toString().padStart(2, '0')}:${Math.floor(Math.max(0, time) % 60).toString().padStart(2, '0')}`;

export function HUD({ hud, mode, engineerId, engine, onPause }: { hud: HUDState; mode: ModeId; engineerId: EngineerClass; engine: GameEngine | null; onPause: () => void }) {
  const engineer = CREWS.find(g => g.id === engineerId)!;
  const mission = MISSIONS.find(m => m.id === mode)!;
  const weapon = WEAPONS.find(w => w.magazine === hud.magazine) ?? WEAPONS[0];
  return <div className={`hud ${hud.aim ? 'is-aiming' : ''} ${hud.health < hud.maxHealth * 0.3 ? 'health-critical' : ''}`}>
    <div className="damage-vignette" style={{ opacity: hud.damaged }} />
    <div className="low-health-vignette" />
    <div className="radar-panel">
      <div className="radar"><span className="radar-ring" /><span className="radar-cone" /><span className="radar-player" />
        {hud.radar.map((enemy, i) => { const dx = enemy.x - hud.position.x, dz = enemy.z - hud.position.z; const x = dx * Math.cos(hud.yaw) - dz * Math.sin(hud.yaw), z = dx * Math.sin(hud.yaw) + dz * Math.cos(hud.yaw); const mag = Math.max(1, Math.hypot(x, z) / 42); return <i key={i} className={`radar-enemy ${enemy.boss ? 'boss' : ''}`} style={{ left: `${50 + x / mag * 1.02}%`, top: `${50 + z / mag * 1.02}%` }} />; })}
      </div><span>BERYL SINK</span>
    </div>
    <div className="shield-panel"><div className="shield-track"><i style={{ transform: `scaleX(${hud.shield / 75})` }} /></div><div className="health-track"><i style={{ transform: `scaleX(${hud.health / hud.maxHealth})` }} /></div><span>{Math.ceil(hud.health)} <small>/ {hud.maxHealth}</small></span></div>
    <div className="hud-mission"><SailMark /><div><p>{mission.label}</p><h2>{mission.title}</h2><span>{mode === 'windtrials' ? `${hud.kills} / 12 ELIMINATIONS` : hud.wave === hud.totalWaves ? 'DEFEAT THE ROTOR MARSHAL' : `CLEAR THE TURBINE · WAVE ${Math.max(1, hud.wave)} / ${hud.totalWaves}`}</span></div></div>
    <button className="hud-pause icon-button" onClick={onPause} aria-label="Pause game"><PauseIcon size={20} /></button>
    <div className={`crosshair ${hud.hit > 0 ? 'hit' : ''} ${weapon.id === 'scout' ? 'scout-crosshair' : ''}`}><i /><i /><i /><i /><span /><b /><b /><b /><b /></div>
    <div className="enemy-markers">{hud.markers.filter(m => !m.boss).map(marker => <div key={marker.id} className="enemy-marker" style={{ left: `${Math.min(88, Math.max(12, marker.x))}%`, top: `${Math.min(90, Math.max(8, marker.y))}%`, opacity: marker.distance > 55 ? 0.35 : 0.85 }}><span>{marker.name}</span><div><i style={{ transform: `scaleX(${marker.hp / marker.maxHp})` }} /></div></div>)}</div>
    <div className="damage-numbers">{hud.damageNumbers.map(number => <span className={number.critical ? 'critical' : ''} key={number.id} style={{ left: `${number.x}%`, top: `${number.y}%` }}>{number.value}</span>)}</div>
    {hud.bossMaxHealth > 0 && <div className="boss-bar"><span><DiamondIcon size={15} weight="fill" />THE ROTOR MARSHAL<small>AXIS MIND</small></span><div><i style={{ transform: `scaleX(${Math.max(0, hud.bossHealth / hud.bossMaxHealth)})` }} /></div></div>}
    {hud.messageTime > 0 && <div className="mission-announcement" key={hud.message}><span className="announcement-rule" /><h2>{hud.message}</h2><p>{hud.subtitle}</p></div>}
    {hud.reviveTime > 0 && <div className="revive-counter"><SailMark /><span>REVIVING IN {Math.ceil(hud.reviveTime)}</span></div>}
    <div className="hud-bottom-left"><div className="super-meter"><ClassMark id={engineerId} /><span><strong>{engineer.super}</strong><span><i style={{ transform: `scaleX(${hud.superCharge / 100})` }} /></span></span><kbd className={hud.superCharge >= 100 ? 'super-ready' : ''}>{hud.superCharge >= 100 ? 'F' : `${Math.floor(hud.superCharge)}%`}</kbd></div><div className="abilities"><AbilityButton icon={<LightningIcon size={23} weight="light" />} hotkey="Q" name={engineer.ability} cooldown={hud.abilityCooldown} onClick={() => engine?.ability()} /><AbilityButton icon={<DiamondIcon size={23} weight="light" />} hotkey="E" name="Elemental grenade" cooldown={hud.grenadeCooldown} onClick={() => engine?.grenade()} /><AbilityButton icon={<HandFistIcon size={23} weight="light" />} hotkey="F" name={engineer.super} cooldown={hud.superCharge >= 100 ? 0 : -1} onClick={() => engine?.superAbility()} /><span className="hud-score"><strong>{hud.score.toLocaleString()}</strong><small>MISSION SCORE</small></span></div></div>
    <div className="ammo-panel"><button className="weapon-label" onClick={() => engine?.cycleWeapon()} aria-label="Switch weapons" title="Switch weapons"><span>{weapon.name}</span><small>{weapon.type}</small></button><WeaponArt type={weapon.id} /><div className={`ammo-count ${hud.ammo < 5 ? 'ammo-low' : ''}`}><strong>{hud.ammo.toString().padStart(2, '0')}</strong><span>/ {hud.reserve}</span></div><button onClick={() => engine?.reload()} className="reload-hint"><kbd>R</kbd>{hud.reloading ? 'RELOADING' : hud.ammo === 0 ? 'RELOAD NOW' : 'RELOAD'}</button>{hud.reloading && <div className="reload-progress"><i style={{ transform: `scaleX(${hud.reloadProgress})` }} /></div>}</div>
    <div className="hud-bottom-center"><span>{formatTime(mode === 'windtrials' ? 240 - hud.time : hud.time)}</span><i /><span>{hud.enemies} HOSTILES</span><i /><span>+{hud.spoolTokens} SPOOL TOKENS</span></div>
    {!hud.pointerLocked && hud.phase === 'playing' && <div className="pointer-hint"><CrosshairIcon size={16} /><span>Click to aim · WASD to move · Arrows also turn</span></div>}
    <div className="game-controls-hint"><kbd>W A S D</kbd> MOVE <kbd>SHIFT</kbd> SPRINT <kbd>SPACE</kbd> JUMP <kbd>ESC</kbd> PAUSE</div>
    <TouchControls engine={engine} />
  </div>;
}

function AbilityButton({ icon, hotkey, name, cooldown, onClick }: { icon: React.ReactNode; hotkey: string; name: string; cooldown: number; onClick: () => void }) {
  return <button className={`ability-button ${cooldown === 0 ? 'ready' : 'cooling'}`} onClick={onClick} title={`${name} (${hotkey})`} aria-label={`${name}${cooldown > 0 ? `, ${Math.ceil(cooldown)} seconds remaining` : ''}`} disabled={cooldown !== 0}>{cooldown > 0 ? <strong>{Math.ceil(cooldown)}</strong> : icon}<kbd>{hotkey}</kbd></button>;
}

function TouchControls({ engine }: { engine: GameEngine | null }) {
  const origin = useRef({ x: 0, y: 0 });
  const lastLook = useRef({ x: 0, y: 0 });
  const stick = useRef<HTMLSpanElement>(null);
  const move = (event: ReactPointerEvent) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const dx = event.clientX - origin.current.x, dy = event.clientY - origin.current.y, length = Math.max(45, Math.hypot(dx, dy));
    const x = dx / length, y = dy / length; engine?.setTouchMove(x, y); if (stick.current) stick.current.style.transform = `translate(${x * 35}px,${y * 35}px)`;
  };
  const endMove = () => { engine?.setTouchMove(0, 0); if (stick.current) stick.current.style.transform = 'translate(0,0)'; };
  return <div className="touch-controls">
    <div className="touch-look" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); lastLook.current = { x: event.clientX, y: event.clientY }; }} onPointerMove={event => { if (!event.currentTarget.hasPointerCapture(event.pointerId)) return; engine?.look((event.clientX - lastLook.current.x) * 1.6, (event.clientY - lastLook.current.y) * 1.6); lastLook.current = { x: event.clientX, y: event.clientY }; }} />
    <div className="touch-stick" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); origin.current = { x: event.clientX, y: event.clientY }; }} onPointerMove={move} onPointerUp={endMove} onPointerCancel={endMove} aria-label="Movement joystick"><span ref={stick} /><i /></div>
    <button className="touch-fire" aria-label="Fire weapon" onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); engine?.setFiring(true); }} onPointerUp={() => engine?.setFiring(false)} onPointerCancel={() => engine?.setFiring(false)}><CrosshairIcon size={29} /></button>
    <button className="touch-jump" aria-label="Jump" onPointerDown={() => engine?.jump()}><ArrowUpIcon size={22} /></button>
  </div>;
}
