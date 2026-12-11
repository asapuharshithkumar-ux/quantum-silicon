import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

function normalizeList(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.attempts)) return payload.attempts;
  if (Array.isArray(payload?.progress)) return payload.progress;
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.results)) return payload.results;
  return [];
}

function extractPassedModuleIds(attemptsPayload, progressPayload) {
  const passedIds = new Set();

  const records = [
    ...normalizeList(attemptsPayload),
    ...normalizeList(progressPayload),
  ];

  if (Array.isArray(progressPayload?.completed_module_ids)) {
    progressPayload.completed_module_ids.forEach((id) => {
      if (id != null) passedIds.add(String(id));
    });
  }

  records.forEach((item) => {
    const score = Number(item?.score ?? 0);
    const total = Number(item?.total_questions ?? 5);
    const pct =
      item?.percentage != null
        ? Number(item.percentage)
        : total > 0
        ? Math.round((score / total) * 100)
        : 0;

    const isPassed =
      item?.passed === true ||
      item?.is_completed === true ||
      item?.completed === true ||
      String(item?.status || "").toLowerCase() === "completed" ||
      pct >= 80;

    const mid = item?.module_id ?? item?.id;
    if (isPassed && mid != null) {
      passedIds.add(String(mid));
    }
  });

  try {
    const cached = JSON.parse(localStorage.getItem("passed_modules") || "[]");
    if (Array.isArray(cached)) {
      cached.forEach((id) => passedIds.add(String(id)));
    }
  } catch {
    // Ignore storage errors
  }

  return passedIds;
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

export default function Certificate({ profile }) {
  const [studentName, setStudentName] = useState(
    profile?.full_name || "Asapu Harshith Kumar"
  );
  const [rollNumber, setRollNumber] = useState(
    profile?.roll_number || "25715A4302"
  );
  const [courseTitle, setCourseTitle] = useState(
    "INTRODUCTION TO QUANTUM TECHNOLOGIES & APPLICATIONS"
  );
  const [awardYear, setAwardYear] = useState("2026");

  const [checking, setChecking] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [progressText, setProgressText] = useState("");

  useEffect(() => {
    if (profile?.full_name) setStudentName(profile.full_name);
    if (profile?.roll_number) setRollNumber(profile.roll_number);
  }, [profile]);

  useEffect(() => {
    let active = true;

    async function verifyEligibility() {
      setChecking(true);
      try {
        const [modsRes, attemptsA, attemptsB, progressA, progressB] =
          await Promise.all([
            apiRequest("/modules/").catch(() => []),
            apiRequest("/quiz/my-attempts").catch(() => []),
            apiRequest("/quiz/attempts").catch(() => []),
            apiRequest("/modules/progress").catch(() => null),
            apiRequest("/progress").catch(() => null),
          ]);
        if (!active) return;

        const modules = normalizeList(modsRes);
        const passedIds = extractPassedModuleIds(
          [...normalizeList(attemptsA), ...normalizeList(attemptsB)],
          progressA || progressB
        );

        const completedCount = modules.filter(
          (m) =>
            m?.is_completed ||
            m?.completed ||
            m?.passed ||
            passedIds.has(String(m?.id))
        ).length;

        if (modules.length > 0 && completedCount === modules.length) {
          setIsUnlocked(true);
        } else {
          setIsUnlocked(false);
          setProgressText(
            `You have completed ${completedCount} of ${modules.length || 3} modules.`
          );
        }
      } finally {
        if (active) setChecking(false);
      }
    }

    verifyEligibility();
    return () => {
      active = false;
    };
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

  if (checking) {
    return (
      <div className="container">
        <div className="card" style={{ color: "#a1a1aa" }}>
          Verifying module completion status...
        </div>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <div className="container">
        <div
          className="card"
          style={{
            maxWidth: "600px",
            margin: "40px auto",
            textAlign: "center",
            padding: "32px 24px",
            borderColor: "rgba(234, 179, 8, 0.45)",
          }}
        >
          <span
            style={{
              fontSize: "12px",
              fontWeight: 700,
              color: "#eab308",
              letterSpacing: "0.8px",
            }}
          >
            CERTIFICATE LOCKED
          </span>
          <h2 style={{ color: "#ffffff", margin: "8px 0" }}>
            Complete All Modules First
          </h2>
          <p style={{ color: "#a1a1aa", marginBottom: "20px" }}>
            {progressText} Pass every module quiz with at least 80% to unlock your official Certificate of Achievement.
          </p>
          <Link to="/modules" className="btn">
            Go to Course Modules
          </Link>
        </div>
      </div>
    );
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
            Back to Modules
          </Link>
          <button type="button" className="btn" onClick={() => window.print()}>
            Download / Print PDF
          </button>
        </div>
      </div>

      <div
        className="card"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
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
            Roll Number
          </label>
          <input
            type="text"
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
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
            Course Title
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

          <rect x="0" y="0" width="1122" height="794" fill="#f7f8fa" />

          <g opacity="0.55">
            {guillocheCurves.map((d, idx) => (
              <path key={idx} d={d} fill="none" stroke="#e2e6ed" strokeWidth="1.2" />
            ))}
          </g>

          <rect x="112" y="0" width="142" height="794" fill="#e6c47a" opacity="0.35" />
          <rect x="118" y="0" width="130" height="794" fill="#102946" />
          <line x1="126" y1="0" x2="126" y2="794" stroke="#dca132" strokeWidth="2" />
          <line x1="240" y1="0" x2="240" y2="794" stroke="#dca132" strokeWidth="2" />

          <path
            d="M 675,184 C 845,134 1002,152 1122,232 L 1122,175 C 990,115 825,120 675,184 Z"
            fill="url(#goldSwooshGrad)"
          />

          <path
            d="M 0,0 L 1122,0 L 1122,188 C 855,112 515,248 0,382 Z"
            fill="url(#navyWaveGrad)"
            filter="url(#softDrop)"
          />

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

          <g filter="url(#softDrop)">
            <polygon points="134,585 176,585 162,718 144,694 120,712" fill="url(#ribbonTailGrad)" />
            <polygon points="190,585 232,585 246,712 222,694 204,718" fill="url(#ribbonTailGrad)" />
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

          <text
            x="675"
            y="260"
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
            y="286"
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
            y="312"
            textAnchor="middle"
            fill="#3f3f46"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="600"
            fontSize="14.5"
            letterSpacing="2.2"
          >
            FOR HONORABLE ACHIEVEMENT TO
          </text>

          <text
            x="675"
            y="398"
            textAnchor="middle"
            fill="#18181b"
            fontFamily="'Great Vibes', Georgia, cursive"
            fontSize="58"
          >
            {studentName || "Asapu Harshith Kumar"}
          </text>
          <line x1="335" y1="418" x2="1015" y2="418" stroke="#27272a" strokeWidth="1.4" />

          {rollNumber && (
            <text
              x="675"
              y="442"
              textAnchor="middle"
              fill="#3f3f46"
              fontFamily="'Montserrat', Arial, sans-serif"
              fontWeight="700"
              fontSize="13"
              letterSpacing="1.8"
            >
              ROLL NO: {String(rollNumber).toUpperCase()}
            </text>
          )}

          <text
            x="675"
            y="474"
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
            y="500"
            textAnchor="middle"
            fill="#52525b"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="500"
            fontSize="12"
            letterSpacing="1.1"
          >
            FOR SUCCESSFULLY COMPLETING ALL MODULES &amp; ASSESSMENTS WITH DISTINCTION
          </text>
          <text
            x="675"
            y="520"
            textAnchor="middle"
            fill="#52525b"
            fontFamily="'Montserrat', Arial, sans-serif"
            fontWeight="600"
            fontSize="12"
            letterSpacing="1.2"
          >
            DEPARTMENT OF ECE • NARAYANA ENGINEERING COLLEGE, NELLORE
          </text>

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

          <g transform="translate(718, 646)">
            <polygon points="-10,16 -4,16 -7,32" fill="#18181b" />
            <polygon points="4,16 10,16 7,32" fill="#18181b" />
            <circle cx="0" cy="0" r="24" fill="none" stroke="#27272a" strokeWidth="1.5" strokeDasharray="3 2" />
            <circle cx="0" cy="0" r="16" fill="#991b1b" />
            <circle cx="0" cy="0" r="11" fill="none" stroke="#fca5a5" strokeWidth="1" />
          </g>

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