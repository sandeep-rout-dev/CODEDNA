/** The small line drawings used on buttons and beside text. All are decoration: the words say the same. */
import type { ReactNode } from "react";

const line = (drawing: ReactNode) => ({ size = 18 }: { size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
       strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{drawing}</svg>
);

export const Sun = line(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" /></>);
export const Moon = line(<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" />);
/** A spark: the glow theme. */
export const Glow = line(<path d="M12 3c.8 5 3 7.6 9 9-6 1.4-8.2 4-9 9-.8-5-3-7.6-9-9 6-1.4 8.2-4 9-9z" />);
export const Down = line(<path d="M6 9l6 6 6-6" />);
export const Left = line(<path d="M15 5l-7 7 7 7" />);
export const Right = line(<path d="M9 5l7 7-7 7" />);
export const Menu = line(<path d="M4 7h16M4 12h16M4 17h16" />);
export const Close = line(<path d="M6 6l12 12M18 6L6 18" />);
export const Plus = line(<path d="M12 5v14M5 12h14" />);
export const Check = line(<path d="M5 12.5l4.5 4.5L19 7.5" />);
export const Upload = line(<path d="M12 16V4M7 9l5-5 5 5M4 20h16" />);
export const Lock = line(<><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>);
export const Person = line(<><circle cx="12" cy="8" r="4" /><path d="M4 20c1.5-4 5-5 8-5s6.5 1 8 5" /></>);
export const Code = line(<path d="M8 5l-5 7 5 7M16 5l5 7-5 7" />);
export const Bars = line(<path d="M5 20v-8M12 20V4M19 20v-5" />);
export const Book = line(<path d="M12 6.5C10 5 7 4.5 3.5 4.5v14c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-14c-3.5 0-6.5.5-8.5 2zM12 6.5v14" />);
export const Dna = line(<path d="M7 3c0 9 10 9 10 18M17 3C17 12 7 12 7 21M8.2 6.5h7.6M8.2 17.5h7.6" />);
export const Pause = line(<path d="M9 6v12M15 6v12" />);
export const Play = line(<path d="M8 5.5v13l10-6.5z" />);

/** The marks of the two companies whose accounts can be used, drawn as each of them asks. */
export const Google = () => (
  <svg aria-hidden="true" width="19" height="19" viewBox="0 0 48 48">
    <path fill="#4285F4" d="M45 24.5c0-1.6-.1-2.7-.4-4H24v7.5h12c-.2 2-1.5 5-4.5 7l6.8 5.3C42.5 36.5 45 31 45 24.5z" />
    <path fill="#34A853" d="M24 46c6 0 11-2 14.6-5.4l-7-5.4c-1.9 1.3-4.4 2.2-7.6 2.2-5.8 0-10.7-3.9-12.5-9.2l-7.2 5.6C8 41 15.4 46 24 46z" />
    <path fill="#FBBC05" d="M11.5 28.2a13.5 13.5 0 0 1 0-8.5l-7.2-5.6a22 22 0 0 0 0 19.7z" />
    <path fill="#EA4335" d="M24 10.6c4.1 0 6.9 1.8 8.5 3.3l6.2-6C35 4.3 30 2 24 2 15.4 2 8 7 4.3 14.1l7.2 5.6c1.8-5.3 6.7-9.1 12.5-9.1z" />
  </svg>
);
export const GitHub = ({ size = 19 }: { size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 16 16" fill="currentColor">
    <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
  </svg>
);
