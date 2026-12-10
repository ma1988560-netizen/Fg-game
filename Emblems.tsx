import type { EngineerClass } from '../game/types';

export function YardMark({ className = '' }: { className?: string }) {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" className={className} aria-hidden="true"><ellipse cx="24" cy="17" rx="17" ry="13"/><path d="M7 17h34M24 4v26M14 7q-7 11 3 22M34 7q7 11-3 22M13 27l6 13m16-13-6 13M18 40h12v5H18Z"/></svg>;
}

export function ClassMark({ id, className = '' }: { id: EngineerClass; className?: string }) {
  return <svg className={className} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
    {id === 'rigger' && <><circle cx="24" cy="24" r="17"/><path d="M24 7v34M7 24h34M12 12l24 24M12 36l24-24"/><circle cx="24" cy="24" r="5" fill="currentColor"/></>}
    {id === 'aerostat' && <><ellipse cx="24" cy="18" rx="16" ry="12"/><path d="M8 18h32M24 6v24M12 28l7 13h10l7-13M19 41v4h10v-4"/></>}
    {id === 'mistwright' && <><path d="M6 13h24a6 6 0 1 0-6-6M6 24h34M6 35h24a6 6 0 1 1-6 6"/><circle cx="10" cy="24" r="4" fill="currentColor"/></>}

  </svg>;
}

export function MissionMark({ id, className = '' }: { id: string; className?: string }) {
  return <svg className={className} viewBox="0 0 56 56" fill="none" stroke="currentColor" strokeWidth="1.35" aria-hidden="true">
    <path d="m28 3 25 25-25 25L3 28Z" opacity=".42"/>
    {id === 'story' && <><path d="m28 11 13 8v15l-13 9-13-9V19Z"/><path d="m15 19 13 8 13-8M28 27v16M21 15l14 23M35 15 21 38"/><circle cx="28" cy="27" r="4" fill="currentColor" stroke="none"/></>}
    {id === 'strike' && <><path d="m14 17 14 7 14-7-7 22H21Z"/><path d="m17 18 11 20 11-20M28 11v13M22 12h12"/><path d="m13 35 7 8h16l7-8"/></>}
    {id === 'windtrials' && <><path d="m17 14 22 25M39 14 17 39M13 13l8 1-7 7ZM43 13l-8 1 7 7ZM14 35l7 7M42 35l-7 7"/><circle cx="28" cy="27" r="12"/></>}
  </svg>;
}

export function SailMark({className=''}:{className?:string}){
 return <svg className={className} viewBox="0 0 64 48" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M3 16 59 4 48 40 8 34 3 16ZM8 22l48-9M11 30l40-7M28 10l8 27"/><rect x="16" y="25" width="12" height="6"/></svg>;
}

export function WeaponArt({ type = 'auto', className = '' }: { type?: string; className?: string }) {
 return <svg className={className} viewBox="0 0 400 150" fill="none" stroke="currentColor" aria-hidden="true"><path d="M30 75h340M65 20v110M330 20v110" opacity=".3"/><rect x="80" y="42" width="228" height="66" rx="12" strokeWidth="2"/>{[0,1,2,3,4,5].map(i=><path key={i} d={`M${104+i*31} 51v48`} strokeWidth="7" opacity={i%2?.45:.9}/>)}<circle cx="57" cy="75" r="20" strokeWidth="3"/><circle cx="337" cy="75" r={type==='handcannon'?26:17} strokeWidth="3"/><path d="M117 26h148M117 123h148" strokeDasharray="3 9"/><text x="200" y="20" textAnchor="middle" fill="currentColor" stroke="none" fontSize="10" letterSpacing="3">PRESSURE CHAMBER / {type==='handcannon'?'PULSE':'CONTINUOUS'}</text></svg>;
}
