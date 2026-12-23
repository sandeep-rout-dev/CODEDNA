/** The line drawings used only on a class's own pages; the others are in icons.tsx. All are decoration: the words say the same. */
import type { ReactNode } from "react";

const line = (drawing: ReactNode) => ({ size = 18 }: { size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{drawing}</svg>
);

export const Search = line(<><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>);
export const Minus = line(<path d="M5 12h14" />);
export const Fit = line(<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />);
export const Bang = line(<path d="M12 5v8.5M12 18.5v.01" />);
export const Printer = line(<path d="M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7z" />);
export const Save = line(<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4 20h16" />);
export const Bin = line(<path d="M4 7h16M9.5 7V4h5v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />);
export const Info = line(<><circle cx="12" cy="12" r="8.5" /><path d="M12 11.5v4.5M12 8v.01" /></>);
export const Blocks = line(<><rect x="3.5" y="3.5" width="11" height="11" rx="2.5" /><rect x="9.5" y="9.5" width="11" height="11" rx="2.5" /></>);
export const Speech = line(<path d="M4 5h16v11H9.5L4 20.5zM8 9h8M8 12.5h5" />);
export const Label = line(<><path d="M3.5 11.5V4.5a1 1 0 0 1 1-1h7l9 9-8 8z" /><path d="M8 8v.01" /></>);
export const Bars = line(<path d="M5 20v-6M12 20V4M19 20v-9" />);
export const Above = line(<path d="M4 20h16M12 16V4M7 9l5-5 5 5" />);
export const Clock = line(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>);
export const Swap = line(<path d="M4 7h13l-3-3M20 17H7l3 3" />);
export const Loop = line(<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M20 3.5V8h-4.5" />);
export const Order = line(<path d="M4 6h9M4 12h16M4 18h12" />);
export const Flask = line(<path d="M9 3.5h6M10 3.5V10l-5 8.5a1.5 1.5 0 0 0 1.3 2.2h11.4a1.5 1.5 0 0 0 1.3-2.2L14 10V3.5M7.5 15h9" />);
export const Links = line(<><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M8.3 10.9l7.4-3.7M8.3 13.1l7.4 3.7" /></>);
