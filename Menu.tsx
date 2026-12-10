import { ArrowRightIcon, CheckIcon, DiamondIcon, GearSixIcon, LightningIcon, LockKeyIcon, PlayIcon, ShieldCheckIcon, SpeakerHighIcon, SpeakerSlashIcon, CaretRightIcon, ArrowUpRightIcon } from '@phosphor-icons/react';
import { ClassMark, YardMark, MissionMark, WeaponArt } from './Emblems';
import { CREWS, MISSIONS, WEAPONS, COLLECTIBLES } from '../game/data';
import type { Screen, Profile, ModeId, EngineerClass, WeaponId } from '../game/types';

interface MenuProps {
  screen: Screen; profile: Profile; mode: ModeId; ready: boolean; previews: Record<ModeId, string>;
  onScreen: (screen: Screen) => void; onMode: (mode: ModeId) => void; onLaunch: () => void;
  onClass: (id: EngineerClass) => void; onWeapon: (id: WeaponId) => void; onSettings: () => void;
  onHelp: () => void; onMute: () => void; onBriefing: () => void; onCollection: (id: string) => void;
}

export function Menu(props: MenuProps) {
  const { screen, profile, mode, ready, previews, onScreen, onMode, onLaunch, onClass, onWeapon, onSettings, onHelp, onMute, onBriefing, onCollection } = props;
  const engineer = CREWS.find(g => g.id === profile.engineer)!;
  const mission = MISSIONS.find(m => m.id === mode)!;
  const rank = 7 + Math.floor(profile.xp / 5000);
  return <div className={`menu-shell screen-${screen}`}>
    <div className="menu-shade" />
    <header className="topbar flex items-center justify-between">
      <button className="wordmark flex items-center" onClick={() => onScreen('play')} aria-label="Nimbus Salvagers home"><span>NIMBUS</span><YardMark /><span className="wordmark-two">SALVAGERS</span></button>
      <nav className="main-nav flex items-center" aria-label="Main navigation">
        {(['play', 'destinations', 'engineer', 'collections'] as Screen[]).map(item => <button key={item} className={screen === item ? 'active' : ''} onClick={() => onScreen(item)} aria-current={screen === item ? 'page' : undefined}>{item}<span className="nav-indicator" /></button>)}
      </nav>
      <div className="header-status flex items-center gap-5">
        <span className="connection"><i />SYSTEM ONLINE</span>
        <span className="header-power flex items-center gap-2"><DiamondIcon size={15} weight="duotone" />{1750 + Math.floor(profile.xp / 200)}</span>
        <button className="icon-button" aria-label="Open settings" onClick={onSettings}><GearSixIcon size={21} weight="light" /></button>
      </div>
    </header>

    {screen === 'play' && <main className="play-menu">
      <section className="hero-copy">
        <div className="season-label flex items-center gap-3"><span className="season-diamond"><DiamondIcon size={11} weight="fill" /></span><span>EPISODE 01</span><span className="label-rule" /><span>ECHOES OF THE FIRST ASCENT</span></div>
        <h1>RIDE THE<br />UPDRAFT<span className="title-period">.</span></h1>
        <p className="hero-description">The stars are calling, Engineer.<br />Your next adventure begins on Cirrus Reach.</p>
        <button className="launch-button flex items-center justify-between" disabled={!ready} onClick={onLaunch}><span className="flex items-center gap-3"><PlayIcon size={16} weight="fill" />{ready ? 'LAUNCH MISSION' : 'CALIBRATING WIND'}</span><ArrowRightIcon size={20} weight="light" /></button>
        <div className="launch-meta flex items-center gap-3"><span className="live-dot" />FREE TO PLAY<span className="meta-separator">/</span><span>WEATHER WINDOW OPEN</span></div>
      </section>
      <div className="scene-caption"><span className="coordinate-cross">+</span><span>28.4° N &nbsp; 106.3° E</span><span className="scene-caption-line" /><span>BERYL SINK, CIRRUS REACH</span></div>
      <aside className="mission-brief">
        <div className="brief-top flex items-center justify-between"><span className="eyebrow">TRACKED MISSION</span><span className="brief-dots">01 <span>/ 03</span></span></div>
        <div className="brief-title flex items-center gap-3"><MissionMark id={mode} /><div><p>{mission.label} <span>·</span> CHAPTER 01</p><h2>{mission.title}</h2></div></div>
        <p className="brief-description">{mission.description}</p>
        <button onClick={onBriefing} className="brief-details flex items-center justify-between"><span>VIEW MISSION DETAILS</span><ArrowUpRightIcon size={17} weight="light" /></button>
      </aside>
      <section className="activities-section">
        <div className="activity-heading flex items-center justify-between"><span className="eyebrow">CHOOSE YOUR NEXT ADVENTURE</span><button className="text-link flex items-center gap-2" onClick={() => onScreen('destinations')}>VIEW DESTINATIONS <ArrowRightIcon size={15} /></button></div>
        <div className="activity-grid">
          {MISSIONS.map((item, i) => <button key={item.id} className={`activity-card ${mode === item.id ? 'selected' : ''}`} onClick={() => onMode(item.id)} aria-pressed={mode === item.id} style={{ '--activity-color': item.color } as React.CSSProperties}>
            <div className="activity-art">{previews[item.id] && <img src={previews[item.id]} alt={`${item.title} — ancient ruins on Cirrus Reach`} />}<div className="activity-art-shade" /><span className="activity-index">0{i + 1}</span><MissionMark id={item.id} /><span className="activity-type">{item.id === 'story' ? 'STORY MISSION' : item.id === 'strike' ? 'COOPERATIVE · AI' : 'COMPETITIVE · BOTS'}</span>{mode === item.id && <span className="activity-selected"><CheckIcon size={13} /></span>}</div>
            <div className="activity-body flex items-center justify-between"><div><span>{item.label}</span><h3>{item.title}</h3></div><ArrowUpRightIcon size={20} weight="light" /></div>
          </button>)}
        </div>
      </section>
      <button className="engineer-tile flex items-center" onClick={() => onScreen('engineer')} aria-label={`Customize your ${engineer.name}`}>
        <span className="engineer-tile-mark"><ClassMark id={profile.engineer} /></span><span className="engineer-tile-copy"><span>YOUR ENGINEER</span><strong>{engineer.name}</strong><small><i style={{ background: engineer.color }} />{engineer.element} subclass</small></span><CaretRightIcon size={20} weight="light" />
      </button>
    </main>}

    {screen === 'destinations' && <main className="subscreen destinations-view">
      <div className="subscreen-title"><p className="eyebrow text-accent">THE CIRRUS REACH</p><h1>CHOOSE YOUR PATH.</h1><p>Every signal is the beginning of a story. Where will yours lead?</p></div>
      <div className="destination-layout">
        <div className="destination-planet"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="cloud-dial" /><span className="planet-label">CIRRUS REACH<span>THE CLOUD SEA</span></span><span className="planet-coordinate">BERYL SINK <i /> SIGNAL DETECTED</span></div>
        <div className="destination-list">{MISSIONS.map(item => <button className={`destination-row ${mode === item.id ? 'selected' : ''}`} key={item.id} onClick={() => onMode(item.id)} aria-pressed={mode === item.id}><MissionMark id={item.id} /><span><small>{item.label} <span> / </span> {item.team}</small><strong>{item.title}</strong><p>{item.detail}</p><em>{item.duration} <span>·</span> {item.difficulty}</em></span>{profile.completedModes.includes(item.id) ? <CheckIcon size={22} /> : <ArrowUpRightIcon size={23} weight="light" />}</button>)}<button className="launch-button flex items-center justify-between" onClick={onLaunch} disabled={!ready}><span className="flex items-center gap-3"><PlayIcon weight="fill" size={16} />LAUNCH {mission.label}</span><ArrowRightIcon size={20} /></button></div>
      </div>
    </main>}

    {screen === 'engineer' && <main className="subscreen engineer-view">
      <div className="subscreen-title"><p className="eyebrow text-accent">A SPARK OF LIFT</p><h1>YOUR ENGINEER.</h1><p>Three paths. One purpose. Make the Lift your own.</p></div>
      <div className="engineer-layout">
        <section className="class-selection"><div className="class-buttons">{CREWS.map(item => <button key={item.id} className={profile.engineer === item.id ? 'active' : ''} onClick={() => onClass(item.id)} aria-pressed={profile.engineer === item.id}><ClassMark id={item.id} /><span>{item.name}</span>{profile.engineer === item.id && <span className="class-selected-dot" />}</button>)}</div><div className="class-info" key={engineer.id}><p className="eyebrow" style={{ color: engineer.color }}>{engineer.title} <span>/ {engineer.element.toUpperCase()}</span></p><h2>{engineer.name}</h2><p>{engineer.description}</p><div className="stat-lines">{['Mobility', 'Resilience', 'Recovery'].map((stat, i) => <div className="stat-line" key={stat}><span>{stat}</span><div><i style={{ transform: `scaleX(${engineer.stats[i] / 100})` }} /></div><strong>{engineer.stats[i]}</strong></div>)}</div><div className="class-ability"><LightningIcon size={23} weight="light" /><div><strong>{engineer.ability}</strong><p>{engineer.abilityDescription}</p></div><kbd>Q</kbd></div><div className="class-ability"><DiamondIcon size={23} weight="light" /><div><strong>{engineer.super}</strong><p>Your ultimate expression of the Lift.</p></div><kbd>F</kbd></div></div></section>
        <div className="engineer-model-label"><ClassMark id={engineer.id} /><span>{engineer.element.toUpperCase()} CLOUDWRIGHT</span><strong>POWER <span>{1750 + Math.floor(profile.xp / 200)}</span></strong></div>
        <section className="loadout-section"><p className="eyebrow">KINETIC LOADOUT</p>{WEAPONS.map(weapon => <button key={weapon.id} onClick={() => onWeapon(weapon.id)} className={`weapon-card ${profile.weapon === weapon.id ? 'selected' : ''}`} aria-pressed={profile.weapon === weapon.id}><WeaponArt type={weapon.id} /><span><small>{weapon.type}</small><strong>{weapon.name}</strong></span>{profile.weapon === weapon.id && <CheckIcon size={17} />}</button>)}<div className="armor-note"><ShieldCheckIcon size={25} weight="light" /><div><strong>Weatherweave gear</strong><p>Equipped · Legendary set</p></div></div><button className="launch-button flex items-center justify-between" onClick={onLaunch} disabled={!ready}><span>READY TO DEPLOY</span><ArrowRightIcon size={20} /></button></section>
      </div>
    </main>}

    {screen === 'collections' && <main className="subscreen collections-view">
      <div className="subscreen-title flex items-end justify-between"><div><p className="eyebrow text-accent">THE STORIES YOU CARRY</p><h1>YOUR COLLECTION.</h1><p>Discover the weapons, armor, and emblems that tell your story.</p></div><div className="collection-count"><strong>{profile.unlocked.length.toString().padStart(2, '0')}</strong><span>/ 06 DISCOVERED</span></div></div>
      <div className="collection-grid">{COLLECTIBLES.map(item => { const unlocked = profile.unlocked.includes(item.id); return <button className={`collection-card ${unlocked ? 'unlocked' : 'locked'}`} key={item.id} onClick={() => onCollection(item.id)} style={{ '--item-color': item.color } as React.CSSProperties}><div className="collection-art"><span className="rarity-label">{item.rarity.toUpperCase()}</span>{item.icon === 'rifle' || item.icon === 'cannon' ? <WeaponArt type={item.icon} /> : item.icon === 'armor' ? <ShieldCheckIcon weight="thin" /> : item.icon === 'emblem' ? <MissionMark id="windtrials" /> : <YardMark />}{unlocked ? <CheckIcon className="collection-lock" size={18} /> : <LockKeyIcon className="collection-lock" size={18} />}</div><div className="collection-body"><span>{item.type}</span><h3>{item.name}</h3><p>{unlocked ? 'DISCOVERED' : 'AWAITING DISCOVERY'}<ArrowUpRightIcon size={16} /></p></div></button>; })}</div>
      <div className="career-stats">{[[profile.victories, 'MISSIONS COMPLETED'], [profile.kills, 'ENEMIES DEFEATED'], [profile.bestScore.toLocaleString(), 'BEST MISSION SCORE'], [profile.spoolTokens.toLocaleString(), 'SPOOL TOKENS EARNED']].map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div>
    </main>}

    <footer className="menu-footer flex items-center justify-between">
      <div className="rank-display flex items-center"><span className="rank-diamond">{rank}</span><span><strong>ENGINEER RANK {rank}</strong><span className="rank-progress"><i style={{ transform: `scaleX(${0.18 + (profile.xp % 5000) / 6100})` }} /></span></span><span className="rank-title">{rank < 9 ? 'EXPLORER' : 'CLOUDWRIGHT'}</span></div>
      <p className="footer-message"><span />Read the clouds. Bring the instruments home.</p>
      <div className="footer-controls flex items-center"><button onClick={onHelp} className="control-link flex items-center gap-2"><kbd>?</kbd><span>CONTROLS</span></button><span className="footer-divider" /><button onClick={onMute} aria-label={profile.settings.volume === 0 ? 'Enable sound' : 'Mute sound'} className="sound-button flex items-center gap-2">{profile.settings.volume === 0 ? <SpeakerSlashIcon size={19} weight="light" /> : <SpeakerHighIcon size={19} weight="light" />}<span>SOUND {profile.settings.volume === 0 ? 'OFF' : 'ON'}</span></button></div>
    </footer>
  </div>;
}
