import { useEffect, useRef, useState } from 'react';
import { ArrowRightIcon, ArrowCounterClockwiseIcon, CheckIcon, DiamondIcon, GearSixIcon, PlayIcon, ShieldCheckIcon, WarningCircleIcon } from '@phosphor-icons/react';
import { GameEngine } from './game/engine';
import { EMPTY_HUD, CREWS, MISSIONS, COLLECTIBLES, WEAPONS } from './game/data';
import { loadProfile, saveProfile, applyResult } from './game/storage';
import { Menu } from './components/Menu';
import { HUD, formatTime } from './components/HUD';
import { Modal } from './components/Modal';
import { YardMark, SailMark, MissionMark, WeaponArt } from './components/Emblems';
import type { HUDState, Profile, Screen, ModeId, EngineerClass, WeaponId, Settings, MissionResult } from './game/types';

type Dialog = 'settings' | 'help' | 'briefing' | `collection:${string}` | null;

export default function App() {
  const container = useRef<HTMLDivElement>(null);
  const engine = useRef<GameEngine | null>(null);
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [screen, setScreen] = useState<Screen>('play');
  const [mode, setMode] = useState<ModeId>('story');
  const [hud, setHUD] = useState<HUDState>(structuredClone(EMPTY_HUD));
  const [ready, setReady] = useState(false);
  const [previews, setPreviews] = useState<Record<ModeId, string>>({ story: '', strike: '', windtrials: '' });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<MissionResult | null>(null);
  const [notice, setNotice] = useState('');
  const initialProfile = useRef(profile);

  useEffect(() => {
    let active = true;
    try {
      const instance = new GameEngine(container.current!, initialProfile.current.settings, {
        onReady: images => { if (active) { setPreviews(images); setReady(true); } },
        onHUD: state => { if (active) setHUD(state); },
        onComplete: complete => { if (active) { setResult(complete); setProfile(previous => applyResult(previous, complete)); } },
        onError: message => { if (active) setError(message); },
      });
      instance.setEngineer(initialProfile.current.engineer); instance.setWeapon(initialProfile.current.weapon); engine.current = instance;
      // A read-only state snapshot helps diagnose rendering and input without adding gameplay cheats.
      Object.defineProperty(window, '__NIMBUS_STATE__', { configurable: true, get: () => ({ phase: instance.hud.phase, position: { ...instance.hud.position }, health: instance.hud.health, shield: instance.hud.shield, ammo: instance.hud.ammo, kills: instance.hud.kills, wave: instance.hud.wave, enemies: instance.hud.enemies, score: instance.hud.score, shots: instance.hud.shots, hits: instance.hud.hits, weapon: instance.weapon.id, engineer: instance.engineer.id, render: { calls: instance.renderer.info.render.calls, triangles: instance.renderer.info.render.triangles }, time: instance.hud.time }) });
      return () => { active = false; instance.dispose(); engine.current = null; delete (window as unknown as Record<string, unknown>).__NIMBUS_STATE__; };
    } catch (cause) {
      setError(`This browser couldn’t open the 3D world. Enable hardware acceleration or use a WebGL 2 browser, then reload. ${cause instanceof Error ? cause.message : ''}`);
    }
    return () => { active = false; };
  }, []);

  useEffect(() => { saveProfile(profile); engine.current?.configure(profile.settings); }, [profile]);
  useEffect(() => { engine.current?.setMenuView(screen === 'engineer' ? 'engineer' : 'landscape'); }, [screen]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === '?' && hud.phase === 'menu' && !dialog) { event.preventDefault(); setDialog('help'); }
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [hud.phase, dialog]);
  useEffect(() => { if (!notice) return; const id = setTimeout(() => setNotice(''), 2400); return () => clearTimeout(id); }, [notice]);

  const ui = () => { engine.current?.audio.start(); engine.current?.audio.ui(); };
  const launch = () => { if (!ready || error) return; setDialog(null); setResult(null); engine.current?.start(mode, profile.engineer, profile.weapon); };
  const selectScreen = (next: Screen) => { ui(); setScreen(next); };
  const selectClass = (id: EngineerClass) => { ui(); setProfile(p => ({ ...p, engineer: id })); engine.current?.setEngineer(id); };
  const selectWeapon = (id: WeaponId) => { ui(); setProfile(p => ({ ...p, weapon: id })); engine.current?.setWeapon(id); };
  const updateSettings = (settings: Partial<Settings>) => setProfile(p => ({ ...p, settings: { ...p.settings, ...settings } }));
  const returnToYard = () => { ui(); setResult(null); setDialog(null); engine.current?.returnToYard(); };
  const mission = MISSIONS.find(m => m.id === mode)!;
  const collection = dialog?.startsWith('collection:') ? COLLECTIBLES.find(i => i.id === dialog.split(':')[1]) : null;

  Object.defineProperty(window, '__REVISION_STATE__', {configurable:true,get:()=>JSON.parse(JSON.stringify(hud))});
  return <div className={`game-app ${profile.settings.reducedMotion ? 'reduced-motion' : ''}`}>
    <div className="world-container" ref={container} />
    <div className="cinematic-grain" />
    {hud.phase === 'menu' && <Menu screen={screen} profile={profile} mode={mode} ready={ready} previews={previews} onScreen={selectScreen} onMode={id => { ui(); setMode(id); }} onLaunch={launch} onClass={selectClass} onWeapon={selectWeapon} onSettings={() => { ui(); setDialog('settings'); }} onHelp={() => { ui(); setDialog('help'); }} onMute={() => { ui(); updateSettings({ volume: profile.settings.volume === 0 ? 0.35 : 0 }); }} onBriefing={() => { ui(); setDialog('briefing'); }} onCollection={id => { ui(); setDialog(`collection:${id}`); }} />}
    {hud.phase !== 'menu' && !result && <HUD hud={hud} mode={mode} engineerId={profile.engineer} engine={engine.current} onPause={() => engine.current?.pause()} />}
    {hud.phase === 'paused' && !dialog && !error && <div className="pause-overlay"><div className="pause-card"><YardMark /><p className="eyebrow text-accent">TAKE A BREATH, ENGINEER</p><h1>THE LIFT CAN WAIT.</h1><p>The wind crew is holding station. Resume when you are ready.</p><button className="launch-button flex items-center justify-between" onClick={() => engine.current?.resume()}><span className="flex items-center gap-3"><PlayIcon size={16} weight="fill" />RESUME MISSION</span><ArrowRightIcon size={20} /></button><button className="pause-secondary" onClick={() => setDialog('settings')}><GearSixIcon size={17} />SETTINGS</button><button className="pause-secondary" onClick={() => setDialog('help')}>CONTROLS & FIELD GUIDE</button><button className="pause-secondary return-orbit" onClick={returnToYard}>RETURN TO THE YARD <ArrowRightIcon size={15} /></button></div></div>}
    {result && <div className="result-overlay"><div className={`result-card ${result.victory ? 'victory' : 'defeat'}`}><div className="result-emblem">{result.victory ? <MissionMark id={mode} /> : <SailMark />}</div><p className="eyebrow text-accent">{result.victory ? 'MISSION COMPLETE' : 'ENGINEER DOWN'}</p><h1>{result.victory ? 'A LEGEND IN THE MAKING.' : 'YOUR STORY ISN’T OVER.'}</h1><p>{result.victory ? 'The weather line is repaired. The balloon yard can cross the cloud sea again.' : 'The Squall won this battle. Take a breath, change your approach, and rise again.'}</p><div className="result-stats"><div><strong>{result.score.toLocaleString()}</strong><span>MISSION SCORE</span></div><div><strong>{result.kills}</strong><span>ELIMINATIONS</span></div><div><strong>{formatTime(result.time)}</strong><span>TIME ELAPSED</span></div><div><strong>{result.shots ? Math.round(result.hits / result.shots * 100) : 0}%</strong><span>ACCURACY</span></div></div>{result.victory && <div className="reward-earned"><DiamondIcon size={24} weight="light" /><div><span>REWARD DISCOVERED</span><strong>{COLLECTIBLES.find(i => i.id === result.reward)?.name}</strong></div><span>+{result.spoolTokens.toLocaleString()} SPOOL TOKENS</span></div>}<div className="result-actions"><button className="launch-button flex items-center justify-between" onClick={result.victory ? returnToYard : launch}><span>{result.victory ? 'RETURN TO THE YARD' : 'RISE AGAIN'}</span><ArrowRightIcon size={20} /></button><button className="outline-button" onClick={result.victory ? launch : returnToYard}>{result.victory ? 'PLAY AGAIN' : 'RETURN TO THE YARD'}</button></div><p className="progress-saved"><CheckIcon size={13} />YOUR ENGINEER PROGRESS IS SAVED</p></div></div>}
    {dialog === 'settings' && <Modal title="MAKE IT YOURS." eyebrow="SETTINGS" onClose={() => setDialog(null)}><p className="dialog-description">Tune your field equipment. Changes apply immediately.</p><div className="settings-form"><label className="setting-row"><span>Master volume<small>Music, weapons, and world audio</small></span><output>{Math.round(profile.settings.volume * 100)}%</output><input aria-label="Master volume" type="range" min="0" max="1" step="0.05" value={profile.settings.volume} onChange={e => updateSettings({ volume: Number(e.target.value) })} /></label><label className="setting-row"><span>Look sensitivity<small>Mouse and touch camera speed</small></span><output>{profile.settings.sensitivity.toFixed(2)}×</output><input aria-label="Look sensitivity" type="range" min="0.25" max="2.5" step="0.05" value={profile.settings.sensitivity} onChange={e => updateSettings({ sensitivity: Number(e.target.value) })} /></label><label className="setting-toggle"><span>Graphics quality<small>High fidelity or improved performance</small></span><select value={profile.settings.quality} onChange={e => updateSettings({ quality: e.target.value as 'high' | 'low' })} aria-label="Graphics quality"><option value="high">High</option><option value="low">Performance</option></select></label><label className="setting-toggle"><span>Reduce motion<small>Less camera movement and ambient animation</small></span><input type="checkbox" checked={profile.settings.reducedMotion} onChange={e => updateSettings({ reducedMotion: e.target.checked })} /></label><label className="setting-toggle"><span>Invert vertical look<small>Reverse the vertical camera direction</small></span><input type="checkbox" checked={profile.settings.invertY} onChange={e => updateSettings({ invertY: e.target.checked })} /></label></div><button className="outline-button full-width" onClick={() => setDialog(null)}>DONE <CheckIcon size={15} /></button></Modal>}
    {dialog === 'help' && <Modal title="KNOW YOUR LIFT." eyebrow="ENGINEER FIELD GUIDE" onClose={() => setDialog(null)} wide><div className="controls-grid">{[['W A S D', 'Move'], ['MOUSE', 'Look around'], ['CLICK', 'Fire weapon'], ['RIGHT CLICK', 'Aim down sights'], ['SHIFT', 'Sprint'], ['SPACE', 'Jump'], ['R', 'Reload'], ['Q', 'Class ability'], ['E', 'Elemental grenade'], ['F', 'Super ability'], ['1 / 2 / 3', 'Switch weapons'], ['ESC / P', 'Pause mission']].map(([key, label]) => <div className="control-row" key={key}><span>{label}</span><kbd>{key}</kbd></div>)}</div><div className="field-notes"><SailMark /><div><strong>A word from your Sailfin</strong><p>Aim for the glowing eye to land precision hits. Take cover for four seconds to regenerate your shield. Use your class ability when surrounded, collect dropped crystals for ammunition, and save your super for the Rotor Marshal.</p><p>Mouse capture unavailable? Hold and drag to look, or turn with the arrow keys. On touchscreens, use the left joystick, drag the right side to look, and hold the crosshair to fire.</p></div></div><button className="outline-button full-width" onClick={() => setDialog(null)}>READY, ENGINEER <ArrowRightIcon size={16} /></button></Modal>}
    {dialog === 'briefing' && <Modal title={mission.title.toUpperCase()} eyebrow={`${mission.label} / MISSION BRIEFING`} onClose={() => setDialog(null)}><div className="briefing-image">{previews[mode] && <img src={previews[mode]} alt="The Beryl gateway on Cirrus Reach" />}<MissionMark id={mode} /></div><p className="dialog-description">{mission.description}</p><div className="briefing-meta"><span>{mission.location}</span><span>{mission.duration} · {mission.team}</span></div><div className="mission-objective"><strong>YOUR OBJECTIVE</strong><p>{mission.detail}</p></div><div className="briefing-reward"><DiamondIcon size={20} /><span>REWARD</span><strong>{COLLECTIBLES.find(i => i.id === mission.reward)?.name}</strong></div><button className="launch-button full-width flex items-center justify-between" onClick={launch} disabled={!ready}><span>LAUNCH MISSION</span><ArrowRightIcon size={20} /></button></Modal>}
    {collection && <Modal title={collection.name.toUpperCase()} eyebrow={`${collection.rarity.toUpperCase()} / ${collection.type.toUpperCase()}`} onClose={() => setDialog(null)}><div className="collection-detail-art">{collection.icon === 'rifle' || collection.icon === 'cannon' ? <WeaponArt type={collection.icon} /> : collection.icon === 'armor' ? <ShieldCheckIcon size={95} weight="thin" /> : <MissionMark id="windtrials" />}</div><p className="dialog-description">{collection.description}</p><div className="collection-status">{profile.unlocked.includes(collection.id) ? <><CheckIcon size={18} /><span>DISCOVERED · IN YOUR COLLECTION</span></> : <><DiamondIcon size={18} /><span>COMPLETE THE ASSOCIATED ACTIVITY TO DISCOVER</span></>}</div>{profile.unlocked.includes(collection.id) && ['coil-nine', 'rainbell', 'longdraft'].includes(collection.id) && <button className="launch-button full-width flex items-center justify-between" onClick={() => { const id: WeaponId = collection.id === 'rainbell' ? 'handcannon' : collection.id === 'longdraft' ? 'scout' : 'auto'; selectWeapon(id); setNotice(`${WEAPONS.find(w => w.id === id)!.name} equipped`); setDialog(null); }}><span>EQUIP WEAPON</span><ArrowRightIcon size={18} /></button>}</Modal>}
    {error && <div className="error-overlay" role="alert"><WarningCircleIcon size={40} weight="light" /><h1>A MOMENT BETWEEN WORLDS.</h1><p>{error}</p><button className="launch-button" onClick={() => window.location.reload()}>RECONNECT <ArrowCounterClockwiseIcon size={18} /></button></div>}
    {notice && <div className="toast" role="status"><CheckIcon size={18} />{notice}</div>}
    {!ready && !error && <div className="loading-status" role="status"><span /><p>CHECKING WEATHER</p><span /></div>}
  </div>;
}
