export function PaintDefs({ id }: { id: string }) {
  return (
    <defs>
      <radialGradient id={`${id}-sea`} cx="50%" cy="40%" r="75%">
        <stop offset="0" stopColor="#DCEDEE" />
        <stop offset="1" stopColor="#B9D4DA" />
      </radialGradient>
      <pattern id={`${id}-waves`} width="28" height="14" patternUnits="userSpaceOnUse">
        <path d="M0 7 Q7 3 14 7 T28 7" fill="none" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="0.8" />
      </pattern>
      <filter id={`${id}-raise`} x="-5%" y="-5%" width="110%" height="115%">
        <feDropShadow dx="1.2" dy="2.5" stdDeviation="1.6" floodColor="#46584F" floodOpacity="0.35" />
      </filter>
      <filter id={`${id}-paint`} x="-2%" y="-2%" width="104%" height="104%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="4" result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale="3" xChannelSelector="R" yChannelSelector="G" result="d" />
        <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="4" seed="9" result="m" />
        <feColorMatrix in="m" type="matrix" values="0 0 0 0 0.42  0 0 0 0 0.45  0 0 0 0 0.25  0 0 0 1.1 -0.35" result="mc" />
        <feComposite in="mc" in2="d" operator="in" result="tex" />
        <feBlend in="tex" in2="d" mode="multiply" />
      </filter>
      <filter id={`${id}-grain`}>
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="2" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
    </defs>
  );
}
