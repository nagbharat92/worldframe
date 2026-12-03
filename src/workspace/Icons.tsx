const paths = {
  panels: 'M3.5 4.5h17v15h-17z M14.5 4.5v15',
  restart: 'M5 10a7.5 7.5 0 1 1 1.5 7 M5 5v5h5',
  external: 'M13 5h6v6 M19 5l-8 8 M17 13v6H5V7h6',
  plus: 'M6 12h12 M12 6v12',
  minus: 'M6 12h12',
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
