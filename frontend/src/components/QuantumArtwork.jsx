export function DilutionRefrigeratorArt() {
  return (
    <svg
      viewBox="0 0 380 540"
      width="100%"
      style={{ maxWidth: "360px", display: "block", margin: "0 auto" }}
      aria-label="Cryogenic Quantum Dilution Refrigerator"
    >
      <defs>
        <linearGradient id="goldPlate" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#92400e" />
          <stop offset="30%" stopColor="#f59e0b" />
          <stop offset="55%" stopColor="#fde68a" />
          <stop offset="80%" stopColor="#d97706" />
          <stop offset="100%" stopColor="#78350f" />
        </linearGradient>
        <linearGradient id="steelRod" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="50%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <radialGradient id="amberGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(245, 158, 11, 0.22)" />
          <stop offset="100%" stopColor="rgba(18, 18, 18, 0)" />
        </radialGradient>
      </defs>

      <ellipse cx="190" cy="280" rx="165" ry="230" fill="url(#amberGlow)" />
      <rect x="75" y="12" width="230" height="16" rx="4" fill="url(#steelRod)" />
      <rect x="95" y="28" width="190" height="12" rx="3" fill="#64748b" />

      <rect x="108" y="40" width="7" height="395" fill="url(#steelRod)" />
      <rect x="265" y="40" width="7" height="395" fill="url(#steelRod)" />
      <rect x="148" y="40" width="5" height="445" fill="url(#steelRod)" />
      <rect x="227" y="40" width="5" height="445" fill="url(#steelRod)" />

      {[126, 136, 162, 174, 190, 206, 218, 244, 254].map((x, i) => (
        <g key={x}>
          <line
            x1={x}
            y1="40"
            x2={x + (i % 2 === 0 ? 4 : -4)}
            y2="455"
            stroke={i % 2 === 0 ? "#fbbf24" : "#94a3b8"}
            strokeWidth="1.6"
            opacity="0.85"
          />
          <circle cx={x} cy="155" r="2.5" fill="#fde68a" />
          <circle cx={x} cy="275" r="2.5" fill="#fde68a" />
          <circle cx={x} cy="385" r="2.5" fill="#fde68a" />
        </g>
      ))}

      <ellipse cx="190" cy="105" rx="108" ry="14" fill="url(#goldPlate)" />
      <rect x="82" y="100" width="216" height="9" rx="4" fill="url(#goldPlate)" />

      <ellipse cx="190" cy="195" rx="98" ry="13" fill="url(#goldPlate)" />
      <rect x="92" y="190" width="196" height="9" rx="4" fill="url(#goldPlate)" />

      <path
        d="M 122 205 Q 190 222 258 205 M 122 220 Q 190 237 258 220 M 122 235 Q 190 252 258 235"
        stroke="#f59e0b"
        strokeWidth="2"
        fill="none"
        opacity="0.8"
      />

      <ellipse cx="190" cy="285" rx="88" ry="12" fill="url(#goldPlate)" />
      <rect x="102" y="280" width="176" height="9" rx="4" fill="url(#goldPlate)" />

      <ellipse cx="190" cy="365" rx="78" ry="11" fill="url(#goldPlate)" />
      <rect x="112" y="360" width="156" height="9" rx="4" fill="url(#goldPlate)" />

      <ellipse cx="190" cy="435" rx="68" ry="10" fill="url(#goldPlate)" />
      <rect x="122" y="430" width="136" height="9" rx="4" fill="url(#goldPlate)" />

      <rect x="156" y="445" width="68" height="58" rx="8" fill="url(#goldPlate)" />
      <rect x="168" y="457" width="44" height="34" rx="4" fill="#18181b" stroke="#fde68a" strokeWidth="1.5" />
      <circle cx="190" cy="474" r="7" fill="#eab308" />
      <line x1="176" y1="474" x2="204" y2="474" stroke="#fde68a" strokeWidth="1.2" />
      <line x1="190" y1="460" x2="190" y2="488" stroke="#fde68a" strokeWidth="1.2" />
    </svg>
  );
}

export function BlochSphereArt() {
  return (
    <svg viewBox="0 0 260 260" width="100%" style={{ maxWidth: "230px" }} aria-label="Bloch Sphere Qubit Representation">
      <circle cx="130" cy="130" r="95" fill="rgba(79, 70, 229, 0.08)" stroke="#eab308" strokeWidth="1.8" />
      <ellipse cx="130" cy="130" rx="95" ry="28" fill="none" stroke="#64748b" strokeDasharray="4 4" strokeWidth="1.4" />
      <line x1="130" y1="22" x2="130" y2="238" stroke="#475569" strokeWidth="1.2" />
      <line x1="22" y1="130" x2="238" y2="130" stroke="#475569" strokeWidth="1.2" />
      <line x1="130" y1="130" x2="184" y2="66" stroke="#38bdf8" strokeWidth="3" />
      <circle cx="184" cy="66" r="5" fill="#38bdf8" />
      <text x="122" y="16" fill="#fde68a" fontSize="13" fontWeight="700">|0⟩</text>
      <text x="122" y="254" fill="#fde68a" fontSize="13" fontWeight="700">|1⟩</text>
      <text x="192" y="64" fill="#38bdf8" fontSize="13" fontWeight="700">|ψ⟩</text>
    </svg>
  );
}

export function QuantumCircuitArt() {
  return (
    <svg viewBox="0 0 360 150" width="100%" style={{ maxWidth: "340px" }} aria-label="Bell State Quantum Circuit">
      <text x="10" y="49" fill="#fde68a" fontSize="13" fontWeight="700">q0 |0⟩</text>
      <text x="10" y="109" fill="#fde68a" fontSize="13" fontWeight="700">q1 |0⟩</text>
      <line x1="62" y1="45" x2="335" y2="45" stroke="#64748b" strokeWidth="2" />
      <line x1="62" y1="105" x2="335" y2="105" stroke="#64748b" strokeWidth="2" />

      <rect x="95" y="25" width="40" height="40" rx="6" fill="#4f46e5" stroke="#818cf8" strokeWidth="1.5" />
      <text x="109" y="51" fill="#ffffff" fontSize="16" fontWeight="700">H</text>

      <line x1="190" y1="45" x2="190" y2="105" stroke="#eab308" strokeWidth="2.5" />
      <circle cx="190" cy="45" r="6" fill="#eab308" />
      <circle cx="190" cy="105" r="14" fill="#18181b" stroke="#eab308" strokeWidth="2.5" />
      <line x1="181" y1="105" x2="199" y2="105" stroke="#eab308" strokeWidth="2" />
      <line x1="190" y1="96" x2="190" y2="114" stroke="#eab308" strokeWidth="2" />

      <rect x="255" y="27" width="36" height="36" rx="6" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
      <text x="267" y="50" fill="#38bdf8" fontSize="13" fontWeight="700">M</text>
      <rect x="255" y="87" width="36" height="36" rx="6" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.5" />
      <text x="267" y="110" fill="#38bdf8" fontSize="13" fontWeight="700">M</text>
    </svg>
  );
}