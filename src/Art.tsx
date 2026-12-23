/** Green and gold illustrations for the three daily totals. */
export function Illustration({ kind }: { kind: 'team' | 'log' | 'clear' }) {
  return (
    <svg
      className="art"
      aria-hidden="true"
      fill="none"
      viewBox="0 0 150 110"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <defs>
        <pattern
          id={kind + '-paper'}
          width="11"
          height="11"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-15)"
        >
          <path d="M11 0H0V11" stroke="#adcdb9" strokeWidth=".9" />
        </pattern>
        <radialGradient id={kind + '-fade'}>
          <stop offset="40%" stopColor="white" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={kind + '-mask'}>
          <ellipse cx="75" cy="56" rx="80" ry="56" fill={'url(#' + kind + '-fade)'} />
        </mask>
      </defs>
      <rect
        height="110"
        width="150"
        fill={'url(#' + kind + '-paper)'}
        mask={'url(#' + kind + '-mask)'}
      />
      <g stroke="#cf9c2b" strokeWidth="1.7">
        <path d="M26 44h6m-3-3v6M117 17h7m-3.5-3.5v7M113 86h5m-2.5-2.5v5" />
        <circle cx="26" cy="73" r="1.7" />
        <circle cx="101" cy="10" r="1" />
      </g>
      <g stroke="#0b4f38" strokeWidth="1.9">
        {kind === 'team' && (
          <>
            <g transform="rotate(10 86 55)">
              <rect x="60" y="25" width="61" height="50" rx="6" fill="#ffdb83" />
              <path d="M114 32v37" stroke="#d39b32" />
            </g>
            <g transform="rotate(-10 73 54)">
              <rect x="39" y="29" width="71" height="56" rx="6" fill="#0b4f38" />
              <rect x="36" y="26" width="71" height="56" rx="6" fill="white" />
              <path d="M36 41v-9a6 6 0 0 1 6-6h59a6 6 0 0 1 6 6v9z" fill="#67b88e" />
              <path d="M65 34h13" strokeWidth="4.5" />
              <rect x="68" y="15" width="7" height="20" rx="3.5" fill="white" />
              <circle cx="71.5" cy="20" r="1" fill="#0b4f38" stroke="none" />
              <circle cx="56" cy="60" r="12" fill="#e4f5e9" stroke="none" />
              <circle cx="56" cy="55" r="4.6" fill="#b8e0ca" />
              <path d="M46.5 69q.5-8 9.5-8t9.5 8q-9.5 6-19 0z" fill="#67b88e" />
              <path d="M74 53h22M74 60h15M74 70h4m4 0h4m4 0h6" />
            </g>
          </>
        )}
        {kind === 'log' && (
          <>
            <g transform="rotate(-9 74 55)">
              <rect x="47" y="20" width="55" height="72" rx="5" fill="#0b4f38" />
              <rect x="44" y="18" width="55" height="72" rx="5" fill="#67b88e" />
              <rect x="50" y="24" width="43" height="60" rx="2" fill="white" />
              <path d="M60 22q0-5 6-5h.5a5 5 0 1 1 10 0h.5q6 0 6 5v5H60z" fill="#ffda77" />
              <circle cx="71.5" cy="17" r="1.1" stroke="none" fill="#0b4f38" />
              <path d="m56 40 2.5 2.5 5-6M68 40h17m-29 14 2.5 2.5 5-6M68 54h17m-29 14 2.5 2.5 5-6M68 68h9" />
            </g>
            <g transform="rotate(31 102 60)">
              <path d="M96 39v-7a5 5 0 0 1 10 0v7" fill="#a6d6bc" />
              <path d="M96 36h10v42l-5 10-5-10z" fill="#ffdb77" />
              <path d="M101 37v40h5V37z" stroke="none" fill="#c58a19" />
              <path d="M96 41h10M96 78l5-2 5 2m-7 6h4" />
            </g>
          </>
        )}
        {kind === 'clear' && (
          <>
            <g transform="rotate(9 79 56)">
              <path d="M79 15q11 11 31 13v20q0 27-31 44-31-16-31-44V28q19-2 31-13z" fill="#0b4f38" />
              <path d="M75 13q11 11 31 13v20q0 27-31 44-31-16-31-44V26q19-2 31-13z" fill="#b8e0ca" />
              <path d="M75 21q10 8 24 10v15q0 22-24 36-24-14-24-36V31q14-2 24-10z" fill="white" />
              <path d="M75 23q9 7 22 9.5V46q0 21-22 34z" fill="#e4f5e9" stroke="none" />
              <path d="m60.5 51 5-5 7 7 13-15 5.5 5-18 20z" fill="#f7c350" />
            </g>
            <path
              d="M113 49q2 9 9 10-8 1-9 10-1-9-9-10 7-1 9-10zM40 19q1 6 6 7-5 1-6 7-1-6-6-7 5-1 6-7z"
              fill="#ffd366"
              strokeWidth="1.5"
            />
          </>
        )}
      </g>
    </svg>
  )
}

// Generic icons, unrelated to any employee's appearance.
export function Avatar({ id }: { id: string }) {
  const index = Array.from(id).reduce((n, c) => n + c.charCodeAt(0), 0) % 6
  const hair = index === 1 || index === 2 || index === 5
  const glasses = index === 2 || index === 4
  return (
    <svg
      className="avatar"
      viewBox="0 0 40 40"
      aria-hidden="true"
      fill="none"
      stroke="#174832"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle
        cx="20"
        cy="20"
        r="20"
        fill={['#ffedbd', '#ddf1e5', '#fff0ca', '#ddf0df', '#d5edde', '#ffefc6'][index]}
        stroke="none"
      />
      {index === 2 && <circle cx="20" cy="9" r="5" fill="#22634a" />}
      {hair && <path d="M10 28c2-4-3-17 7-19s12 3 13 19Z" fill="#22634a" />}
      <path d="M7.5 36q1-8 9-9h7q8 1 9 9q-12.5 9-25 0" fill={index % 2 ? '#f4c658' : '#53a87f'} />
      <path d="M17 23v4l3 4 3-4v-4" fill="#fff" />
      <path d="M12 17q0-8 8-8t8 8v2q2 2-1 4-2 4-7 4t-7-4q-3-2-1-4Z" fill="#fff" />
      {hair ? (
        <path d="M11.5 18Q10 8 20 8q9 0 8.5 10-6-1-9-6-2 5-8 6Z" fill="#22634a" />
      ) : index === 3 ? (
        <path d="M11.5 18q-2-9 5-9 10-4 12 1-2 1-2 2 4 2 2 6l-3-4q-4 2-10 0Z" fill="#22634a" />
      ) : (
        <>
          <path d="M11 16a9 9 0 0 1 18 0v1H11Z" fill="#f4c658" />
          <path d="m18 12-.5-5h5L22 12M10 16h20v2H10z" fill="white" />
        </>
      )}
      <path d="M17 19.5v1m6-1v1m-4.5 3q1.5 1 3 0" />
      {glasses && (
        <g strokeWidth="1">
          <circle cx="16.5" cy="20" r="2.6" />
          <circle cx="23.5" cy="20" r="2.6" />
          <path d="M19.2 20h1.6" />
        </g>
      )}
      <path d="m16 27-2 1 2 5 4-2 4 2 2-5-2-1-4 4z" fill="#fff" />
    </svg>
  )
}
