const paths = {
  phone: 'M7.5 3.5h9a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1.5-1.5ZM11 17.5h2',
  back: 'm10 5-7 7 7 7m-7-7h17',
  panels: 'M3.5 4.5h17v15h-17z M14.5 4.5v15',
  restart: 'M5 10a7.5 7.5 0 1 1 1.5 7 M5 5v5h5',
  external: 'M13 5h6v6 M19 5l-8 8 M17 13v6H5V7h6',
  plus: 'M6 12h12 M12 6v12',
  minus: 'M6 12h12',
  fitSelection: 'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4 M9 8h6v8H9z',
  fitAll: 'M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4 M8 8h3v8H8z M14 10h3v6h-3z',
  home: 'm4 10 8-6 8 6 M6 9v11h12V9 M10 20v-6h4v6',
  loop: 'm16 3 3 3-3 3m3-3H7a3 3 0 0 0-3 3v2m4 10-3-3 3-3m-3 3h12a3 3 0 0 0 3-3v-2',
} as const;

export function Icon({ name }: { name: keyof typeof paths | 'play' | 'pause' }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {name === 'play' ? <path d="M8 5v14l11-7z" fill="currentColor" />
        : name === 'pause' ? <path d="M8 6v12m8-12v12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          : <path d={paths[name]} stroke="currentColor" strokeWidth="1.6"
            strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  );
}
