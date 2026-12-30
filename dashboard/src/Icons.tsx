import type { CSSProperties } from 'react';
const paths: Record<string, React.ReactNode> = {
  globe: <><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"/></>,
  world: <><circle cx="12" cy="12" r="9"/><path d="m5 7 4 1 2 3-2 2 1 5 3 2 2-5 4-3-2-3-4-1-2-5"/></>,
  technology: <><rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3"/></>,
  finance: <><path d="M4 19h16M6 16v-4m5 4V9m5 7V6M4 9l6-4 4 2 6-5"/></>,
  science: <><path d="M9 3h6m-5 0v7l-6 9c-1 2 1 2 2 2h12c1 0 3 0 2-2l-6-9V3M7 16h10"/></>,
  health: <><path d="M12 20 4 12c-5-6 3-11 8-5 5-6 13-1 8 5zM7 12h3l2-4 2 8 2-4h2"/></>,
  climate: <><path d="M20 4C8 3 3 8 5 15s13 8 15-11ZM4 21 16 9"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15 15 5 5"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></>,
  pin: <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  minus: <path d="M5 12h14"/>,
  reset: <><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></>,
  arrow: <><path d="M7 17 17 7M8 7h9v9"/></>,
  chevron: <path d="m7 10 5 5 5-5"/>,
  layers: <><path d="m3 8 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5M3 17l9 5 9-5"/></>,
  list: <><path d="M9 6h12M9 12h12M9 18h12M3 6h2m-2 6h2m-2 6h2"/></>,
};
export default function Icon({ name, size = 18, style }: { name: string; size?: number; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>{paths[name] || paths.globe}</svg>;
}
