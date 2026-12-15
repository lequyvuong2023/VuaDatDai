import type { SkyClass } from '@/lib/sky-rpg';

/** Original vector emblems; shared across skill buttons without image downloads. */
export function SkillArt({ classId, index }: { classId: SkyClass; index: number }) {
  return <svg viewBox="0 0 64 64" aria-hidden="true" className="sky-skill-art" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
    {index === 3 ? <>
      <path d="M32 7 49 15v17c0 12-10 20-17 25-7-5-17-13-17-25V15Z" fill="currentColor" opacity=".2"/>
      <path d="M32 7 49 15v17c0 12-10 20-17 25-7-5-17-13-17-25V15Z"/>
      <path d="M32 23v19M23 32h18" strokeWidth="5"/>
      <path d="M8 15v8M4 19h8M55 42v8M51 46h8"/>
    </> : classId === 'magician' ? <>
      {index === 0 ? <><circle cx="32" cy="32" r="15" fill="currentColor" opacity=".25"/><path d="m32 13 6 12 13 7-13 7-6 12-6-12-13-7 13-7Z"/><circle cx="32" cy="32" r="6" fill="currentColor"/><path d="m8 9 9 7M48 48l8 8M52 12l-5 7"/></> : index === 1 ? <><path d="M33 6c2 17 20 17 18 35-1 10-10 16-20 16S12 51 13 39c0-9 7-16 11-21-1 11 2 12 5 9 5-5 4-14 4-21Z" fill="currentColor" opacity=".28"/><path d="M33 6c2 17 20 17 18 35-1 10-10 16-20 16S12 51 13 39c0-9 7-16 11-21-1 11 2 12 5 9 5-5 4-14 4-21Z"/><path d="m32 31 8 13-8 8-8-8Z" fill="currentColor"/></> : <><path d="m35 5-20 29h15l-5 25 24-34H34Z" fill="currentColor"/><path d="m8 13 7 4M50 48l7 4M52 10l-3 7M8 47l7-4"/></>}
    </> : classId === 'acrobat' ? <>
      <path d="M18 8c27 8 27 40 0 48M18 8v48" strokeWidth="4"/>
      <path d="M7 32h45m-10-9 10 9-10 9M9 26l8 6-8 6"/>
      {index > 0 && <path d="M9 13h41m-7-6 7 6-7 6" opacity=".7"/>}
      {index === 2 && <path d="M9 51h41m-7-6 7 6-7 6" opacity=".7"/>}
    </> : <>
      <path d="m17 43 5 5L53 17l-1-10-10 1Z" fill="currentColor" opacity=".3"/>
      <path d="m17 43 5 5L53 17l-1-10-10 1ZM14 37l13 13M19 46 9 56M7 52l5 5M27 38l17-17"/>
      {index === 1 && <path d="m7 17 7 3-2 8M27 8l-2 7M48 37l8 4"/>}
      {index === 2 && <><path d="M8 31C5 10 31 2 47 7M55 32c4 21-21 32-38 24" strokeWidth="4"/><path d="m42 4 6 3-6 5M21 51l-5 5 8 3"/></>}
    </>}
  </svg>;
}