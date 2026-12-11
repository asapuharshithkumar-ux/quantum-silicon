import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

function getStoredStudentName() {
  try {
    const rawUser = localStorage.getItem("user");
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.full_name) return parsed.full_name;
    }
  } catch {
    // Ignore storage parse errors
  }
  return "Asapu Harshith Kumar";
}

function buildStarburstPoints(cx, cy, spikes, outerR, innerR) {
  const pts = [];
  const total = spikes * 2;
  for (let i = 0; i < total; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (Math.PI * i) / spikes - Math.PI / 2;
    const x = (cx + r * Math.cos(angle)).toFixed(2);
    const y = (cy + r * Math.sin(angle)).toFixed(2);
    pts.push(`${x},${y}`);
  }
  return pts.join(" ");
}

export default function Certificate() {
  const [studentName, setStudentName] = useState(getStoredStudentName);
  const [courseTitle, setCourseTitle] = useState(
    "INTRODUCTION TO QUANTUM TECHNOLOGIES & APPLICATIONS"
  );
  const [awardYear, setAwardYear] = useState("2026");

  useEffect(() => {
    apiRequest("/auth/me")
      .then((profile) => {
        if (profile?.full_name) {
          setStudentName(profile.full_name);
        }
      })
      .catch(() => {});
  }, []);

  const sealPolygon = useMemo(() => buildStarburstPoints(183, 535, 28, 84, 77), []);

  const guillocheCurves = useMemo(() => {
    const paths = [];
    for (let i = 0; i < 24; i += 1) {
      const offset = i * 26;
      paths.push(
        `M ${-60 + offset * 0.4},794 C ${180 + offset},520 ${360 + offset},240 ${620 + offset},-20`
      );
    }
    return paths;
  }, []);

  function handlePrintCertificate() {
    window.print();
  }

  return (
    <div className="container">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@700;800&family=Great+Vibes&family=Montserrat:wght@500;600;700&display=swap');

        @media print {
          @page {
            size: A4 landscape;
            margin: 0;
          }
          body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body * {
            visibility: hidden;
          }
          #quantum-certificate-sheet,
          #quantum-certificate-sheet * {
            visibility: visible;
          }
          #quantum-certificate-sheet {
            position: fixed;
            inset: 0;
            width: 100vw !important;
            height: 100vh !important;
            max-width: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            margin: 0 !important;
          }
        }
      `}</style>

      {/* Top Controls (hidden when printing/saving PDF) */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "18px",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <span
            style={{
              fontSize: "12px",
              fontWeight: 700,
              color: "#eab308",
              letterSpacing: "0.8px",
            }}
          >
            QUANTUM SILICON • OFFICIAL COURSE CREDENTIAL
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            Certificate of Achievement
          </h2>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link to="/modules" className="btn btn-secondary">
            ← Back to Modules
          </Link>
          <button type="button" className="btn" onClick={handlePrintCertificate}>
            Download / Print PDF 🖨️
          </button>
        </div>
      </div>

      {/* Optional Quick Name / Title Customizer */}
      <div
        className="card"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "12px",
          marginBottom: "20px",
        }}
      >
        <div>
          <label
            style={{
              display: "block",
              fontSize: "12px",
              color: "#eab308",
              fontWeight: 600,
              marginBottom: "4px",
            }}
          >
            Recipient Name
          </label>
          <input
            type="text"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: "6px",
              border: "1px solid rgba(255,255,255,0.16)",
              background: "#09090b",
              color: "#ffffff",
            }}
          />
        </div>

        <div>
          <label
            style={{
              display: "block",
              fontSize: "12px",
              color: "#eab308",
              fontWeight: 600,
              marginBottom: "4px",
            }}
          >
            Course / Achievement Title
          </label>
          <input
            type="text"
            value={courseTitle}
            onChange={(e) => setCourseTitle(e.target.value)}
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: "6px",
              border: "1px solid rgba(255,255,255,0.16)",
              background: "#09090b",
              color: "#ffffff",
            }}
          />
        </div>

        <div>
          <label
            style={{
              display: "block",
              fontSize: "12px",
              color: "#eab308",
              fontWeight: 600,
              marginBottom: "4px",
            }}
          >
            Award Year
          </label>
          <input
            type="text"
            value={awardYear}
            onChange={(e) => setAwardYear(e.target.value)}
            style={{
              width: "100%",
              padding: "8px 10px",
              borderRadius: "6px",
              border: "1px solid rgba(255,255,255,0.16)",
              background: "#09090b",
              color: "#ffffff",
            }}
          />
        </div>
      </div>

      {/* High-Resolution Vector Certificate Sheet */}
      <div
        id="quantum-certificate-sheet"
        style={{
          width: "100%",
          maxWidth: "1040px",
          margin: "0 auto",
          borderRadius: "10px",
          overflow: "hidden",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.55)",
          background: "#f8f9fb",
        }}
      >
        <svg
          viewBox="0 0 1122 794"
          width="100%"
          style={{ display: "block", height: "auto" }}
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="navyWaveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0d223a" />
              <stop offset="55%" stopColor="#163559" />
              <stop offset="100%" stopColor="#1e4470" />
            </linearGradient>

            <linearGradient id="goldTitleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fae08c" />
              <stop offset="50%" stopColor="#d99b26" />
              <stop offset="100%" stopColor="#a96e10" />
            </linearGradient>

            <linearGradient id="goldSwooshGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#b97a16" />
              <stop offset="55%" stopColor="#f3c657" />
              <stop offset="100%" stopColor="#c7871b" />
            </linearGradient>

            <radialGradient id="goldSealGrad" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#fff0ad" />
              <stop offset="48%" stopColor="#e3a732" />
              <stop offset="85%" stopColor="#b87b16" />
              <stop offset="100%" stopColor="#8f5b0a" />
            </radialGradient>

            <linearGradient id="ribbonTailGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#b57614" />
              <stop offset="50%" stopColor="#eab13c" />
              <stop offset="100%" stopColor="#9e640c" />
            </linearGradient>

            <filter id="softDrop" x="-10%" y="-10%" width="125%" height="125%">
              <feDropShadow dx="0" dy="4" stdDeviation="5" floodColor="#000000" floodOpacity="0.28" />
            </filter>
          </defs>

          {/* Base Off-White Paper */}
          <rect x="0" y="0" width="1122" height="794" fill="#f7f8fa" />

          {/* Subtle Guilloche Wave Lines */}
          <g opacity="0.55">
            {guillocheCurves.map((d, idx) => (
              <path key={idx} d={d} fill="none" stroke="#e2e6ed" strokeWidth="1.2" />
            ))}
          </g>

          {/* Left Vertical Navy & Gold Ribbon */}
          <rect x="112" y="0" width="142" height="794" fill="#e6c47a" opacity="0.35" />
          <rect x="118" y="0" width="130" height="794" fill="#102946" />
          <line x1="126" y1="0" x2="126" y2="794" stroke="#dca132" strokeWidth="2" />
          <line x1="240" y1="0" x2="240" y2="794" stroke="#dca132" strokeWidth="2" />

          {/* Top-Right Metallic Gold Swoosh Under Navy Wave */}
          <path
            d="M 675,184 C 845,134 1002,152 1122,232 L 1122,175 C 990,115 825,120 675,184 Z"
            fill="url(#goldSwooshGrad)"
          />

          {/* Top Sweeping Navy Blue Wave Banner */}
          <path
            d="M 0,0 L 1122,0 L 1122,188 C 855,112 515,248 0,382 Z"
            fill="url(#navyWaveGrad)"
            filter="url(#softDrop)"
          />

          {/* Header Title: CERTIFICATE OF ACHIEVEMENT */}
          <text
            x="96"
            y="128"
            fill="url(#goldTitleGrad)"
            fontFamily="'Cinzel', Georgia, serif"
            fontWeight="800"
            fontSize="62"
            letterSpacing="3"
            filter="url(#softDrop)"
          >
            CERTIFICATE
          </text>
          <text
            x="102"
            y="165"
            fill="#ffffff"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="600"
            fontSize="21"
            letterSpacing="4.5"
          >
            OF ACHIEVEMENT
          </text>

          {/* Left Gold Rosette Medal & Ribbon Tails */}
          <g filter="url(#softDrop)">
            {/* Left & Right V-Notched Gold Ribbon Tails */}
            <polygon points="134,585 176,585 162,718 144,694 120,712" fill="url(#ribbonTailGrad)" />
            <polygon points="190,585 232,585 246,712 222,694 204,718" fill="url(#ribbonTailGrad)" />

            {/* Scalloped 28-Point Gold Rosette */}
            <polygon
              points={sealPolygon}
              fill="url(#goldSealGrad)"
              stroke="#9a640d"
              strokeWidth="1.5"
            />
            <circle
              cx="183"
              cy="535"
              r="65"
              fill="url(#goldSealGrad)"
              stroke="#8f5b0a"
              strokeWidth="2"
            />
            <circle
              cx="183"
              cy="535"
              r="58"
              fill="none"
              stroke="#fff3bd"
              strokeWidth="1.3"
              strokeDasharray="3 2"
            />

            {/* Rosette Text */}
            <text
              x="183"
              y="514"
              textAnchor="middle"
              fill="#1a1a1a"
              fontFamily="'Great Vibes', cursive"
              fontSize="31"
            >
              Best
            </text>
            <text
              x="183"
              y="547"
              textAnchor="middle"
              fill="#111827"
              fontFamily="'Montserrat', Arial, sans-serif"
              fontWeight="800"
              fontSize="24"
              letterSpacing="1"
            >
              AWARD
            </text>
            <text
              x="183"
              y="573"
              textAnchor="middle"
              fill="#111827"
              fontFamily="'Montserrat', Arial, sans-serif"
              fontWeight="700"
              fontSize="19"
            >
              {awardYear || "2026"}
            </text>
          </g>

          {/* Right-Side Presentation Header */}
          <text
            x="675"
            y="264"
            textAnchor="middle"
            fill="#27272a"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="700"
            fontSize="17"
            letterSpacing="2.5"
          >
            THIS CERTIFICATE
          </text>
          <text
            x="675"
            y="290"
            textAnchor="middle"
            fill="#3f3f46"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="600"
            fontSize="14.5"
            letterSpacing="2.2"
          >
            IS PROUDLY PRESENTED
          </text>
          <text
            x="675"
            y="316"
            textAnchor="middle"
            fill="#3f3f46"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="600"
            fontSize="14.5"
            letterSpacing="2.2"
          >
            FOR HONORABLE ACHIEVEMENT TO
          </text>

          {/* Recipient Script Name + Underline */}
          <text
            x="675"
            y="404"
            textAnchor="middle"
            fill="#18181b"
            fontFamily="'Great Vibes', Georgia, cursive"
            fontSize="58"
          >
            {studentName || "Asapu Harshith Kumar"}
          </text>
          <line x1="335" y1="424" x2="1015" y2="424" stroke="#27272a" strokeWidth="1.4" />

          {/* Course Title & Institution Details */}
          <text
            x="675"
            y="462"
            textAnchor="middle"
            fill="#18181b"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="700"
            fontSize="15.5"
            letterSpacing="1.3"
          >
            {String(courseTitle || "").toUpperCase()}
          </text>
          <text
            x="675"
            y="490"
            textAnchor="middle"
            fill="#52525b"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="500"
            fontSize="12"
            letterSpacing="1.1"
          >
            FOR SUCCESSFULLY COMPLETING ALL MODULES & ASSESSMENTS WITH DISTINCTION
          </text>
          <text
            x="675"
            y="510"
            textAnchor="middle"
            fill="#52525b"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="600"
            fontSize="12"
            letterSpacing="1.2"
          >
            DEPARTMENT OF ECE • NARAYANA ENGINEERING COLLEGE, NELLORE
          </text>

          {/* Bottom Signature Lines & Dual Seal Emblems */}
          {/* Left Signature */}
          <line x1="360" y1="652" x2="555" y2="652" stroke="#27272a" strokeWidth="1.3" />
          <text
            x="457"
            y="672"
            textAnchor="middle"
            fill="#18181b"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="700"
            fontSize="12"
            letterSpacing="1.4"
          >
            DR. KANTE MURALI
          </text>
          <text
            x="457"
            y="689"
            textAnchor="middle"
            fill="#52525b"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="600"
            fontSize="10.5"
            letterSpacing="1.3"
          >
            HOD • DEPT. OF ECE
          </text>

          {/* Center Dual Emblem Seals */}
          {/* Emblem 1: Dark Laurel Verified Badge */}
          <g transform="translate(632, 646)">
            <circle cx="0" cy="0" r="24" fill="none" stroke="#27272a" strokeWidth="1.5" strokeDasharray="3 2" />
            <circle cx="0" cy="0" r="18" fill="none" stroke="#27272a" strokeWidth="1.2" />
            <text
              x="0"
              y="3"
              textAnchor="middle"
              fill="#18181b"
              fontFamily="'Montserrat', Arial, sans-serif"
              fontWeight="800"
              fontSize="6.5"
              letterSpacing="0.5"
            >
              VERIFIED
            </text>
          </g>

          {/* Emblem 2: Crimson Wax Laurel Seal */}
          <g transform="translate(718, 646)">
            <polygon points="-10,16 -4,16 -7,32" fill="#18181b" />
            <polygon points="4,16 10,16 7,32" fill="#18181b" />
            <circle cx="0" cy="0" r="24" fill="none" stroke="#27272a" strokeWidth="1.5" strokeDasharray="3 2" />
            <circle cx="0" cy="0" r="16" fill="#991b1b" />
            <circle cx="0" cy="0" r="11" fill="none" stroke="#fca5a5" strokeWidth="1" />
          </g>

          {/* Right Signature */}
          <line x1="795" y1="652" x2="990" y2="652" stroke="#27272a" strokeWidth="1.3" />
          <text
            x="892"
            y="672"
            textAnchor="middle"
            fill="#18181b"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="700"
            fontSize="12"
            letterSpacing="1.4"
          >
            SIGNATURE
          </text>
          <text
            x="892"
            y="689"
            textAnchor="middle"
            fill="#52525b"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="600"
            fontSize="10.5"
            letterSpacing="1.3"
          >
            PRINCIPAL / COORDINATOR
          </text>
        </svg>
      </div>
    </div>
  );
}