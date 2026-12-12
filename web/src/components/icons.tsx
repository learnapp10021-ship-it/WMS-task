/* Satu set ikon garis (24x24, tebal 1.75) agar tidak perlu dependensi tambahan */
const P = {
  home: "M3 10.5L12 3l9 7.5M5 9.5V21h5v-6h4v6h5V9.5",
  mon: "M3 12h4l3-8 4 16 3-8h4",
  dash: "M4 4h6v8H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 16h6v4H4z",
  rak: "M4 3v18M20 3v18M4 9h16M4 17h16",
  sel: "M12 4l9 16H3zM12 10v4M12 17v.01",
  dev: "M4 20V10M10 20V4M16 20v-7M22 20H2M19 8l2-2-2-2",
  adj: "M14 3H6v18h12V7zM14 3v4h4M12 10v7M9 14.500l3 3 3-3",
  data: "M4 6c0-1.700 3.600-3 8-3s8 1.300 8 3-3.600 3-8 3-8-1.300-8-3zM4 6v12c0 1.700 3.600 3 8 3s8-1.300 8-3V6M4 12c0 1.700 3.600 3 8 3s8-1.300 8-3",
  hist: "M3 12a9 9 0 109-9 9 9 0 00-6.400 2.700L3 8M3 3v5h5M12 7v5l3 2",
  set: "M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M18 6a2 2 0 11-4 0 2 2 0 014 0zM10 12a2 2 0 11-4 0 2 2 0 014 0zM20 18a2 2 0 11-4 0 2 2 0 014 0z",
  pro: "M9 4h6v3H9zM7 5H5v16h14V5h-2M9 12h6M9 16h4",
  menu: "M4 6h16M4 12h16M4 18h16",
  x: "M6 6l12 12M18 6L6 18",
  left: "M15 6l-6 6 6 6",
  right: "M9 6l6 6-6 6",
  search: "M18 11a7 7 0 11-14 0 7 7 0 0114 0zM20 20l-4-4",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  check: "M5 12.500l4.500 4.500L19 7.500",
  alert: "M12 8v5M12 16.500v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  info: "M12 11v5M12 8v.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
  down: "M12 4v11M7 11l5 5 5-5M5 20h14",
  up: "M12 16V5M7 9l5-5 5 5M5 20h14",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  file: "M14 3H6v18h12V7zM14 3v4h4",
  refresh: "M20 11a8 8 0 00-14.900-3M4 4v4h4M4 13a8 8 0 0014.900 3M20 20v-4h-4",
  trash: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6",
  out: "M16 17l5-5-5-5M21 12H9M12 21H5a2 2 0 01-2-2V5a2 2 0 012-2h7",
  eye: "M2.500 12C3.500 10.200 7 6 12 6s8.500 4.200 9.500 6c-1 1.800-4.500 6-9.500 6S3.500 13.800 2.500 12zM15 12a3 3 0 11-6 0 3 3 0 016 0z",
  eyeOff: "M3 3l18 18M10.600 6.100A9.800 9.800 0 0112 6c5 0 8.500 4.200 9.500 6a12 12 0 01-2.600 3.200M6.500 7.600C4.400 9 3 11 2.500 12c1 1.800 4.500 6 9.500 6 1.600 0 3-.4 4.200-1M9.900 9.900a3 3 0 004.200 4.200",
} as const;
export type IconName = keyof typeof P;
export const Icon = ({ name, className = "size-4" }: { name: IconName; className?: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={`flex-none fill-none stroke-current stroke-[1.75] ${className}`} strokeLinecap="round" strokeLinejoin="round"><path d={P[name]} /></svg>
);
export const Logo = ({ className = "size-8" }: { className?: string }) => (
  <span className={`grid flex-none place-items-center rounded-lg bg-pri text-onp ${className}`} aria-hidden="true"><Icon name="rak" className="size-[55%] stroke-2!" /></span>
);
