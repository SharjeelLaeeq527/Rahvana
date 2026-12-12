/** Chapter colours from the desktop design (line colour + liquid fill stops), backed by desktop.css tokens. */
export const CHAPTER_COLORS = [
  { col: "var(--rvd-ch0-col)", la: "var(--rvd-ch0-la)", lm: "var(--rvd-ch0-lm)", lb: "var(--rvd-ch0-lb)" },
  { col: "var(--rvd-ch1-col)", la: "var(--rvd-ch1-la)", lm: "var(--rvd-ch1-lm)", lb: "var(--rvd-ch1-lb)" },
  { col: "var(--rvd-ch2-col)", la: "var(--rvd-ch2-la)", lm: "var(--rvd-ch2-lm)", lb: "var(--rvd-ch2-lb)" },
  { col: "var(--rvd-ch3-col)", la: "var(--rvd-ch3-la)", lm: "var(--rvd-ch3-lm)", lb: "var(--rvd-ch3-lb)" },
] as const;

export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
