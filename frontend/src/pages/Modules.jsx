import { useEffect, useState } from "react";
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

export default function Modules() {
  const [modules, setModules] = useState([]);
  const [passedIds, setPassedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCourseData() {
      setLoading(true);
      setError("");
      try {
        const [modsRes, attemptsA, attemptsB, progressA, progressB] =
          await Promise.all([
            apiRequest("/modules/"),
            apiRequest("/quiz/my-attempts").catch(() => null),
            apiRequest("/quiz/attempts").catch(() => null),
            apiRequest("/modules/progress").catch(() => null),
            apiRequest("/progress").catch(() => null),
          ]);

        if (!active) return;

        const list = normalizeList(modsRes);
        setModules(list);

        const mergedPassed = extractPassedModuleIds(
          [...normalizeList(attemptsA), ...normalizeList(attemptsB)],
          progressA || progressB
        );
        setPassedIds(mergedPassed);
      } catch (err) {
        if (active) setError(err.message || "Failed to load course modules.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadCourseData();
    return () => {
      active = false;
    };
  }, []);

  const isModuleCompleted = (mod) =>
    Boolean(
      mod?.is_completed ||
        mod?.completed ||
        mod?.passed ||
        String(mod?.status || "").toLowerCase() === "completed" ||
        passedIds.has(String(mod?.id))
    );

  const completedCount = modules.filter(isModuleCompleted).length;
  const allCompleted = modules.length > 0 && completedCount === modules.length;

  return (
    <div className="container">
      {/* Restored Course Introduction & Syllabus Overview Card */}
      <div
        className="card"
        style={{
          marginBottom: "20px",
          borderColor: "rgba(234, 179, 8, 0.35)",
          background:
            "linear-gradient(135deg, rgba(234, 179, 8, 0.08), rgba(24, 24, 27, 0.96))",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "10px",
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
              JNTUA III B.TECH I SEM • DEPT. OF ECE • NARAYANA ENGINEERING COLLEGE, NELLORE
            </span>
            <h2 style={{ margin: "6px 0 6px 0", color: "#ffffff" }}>
              Introduction to Quantum Technologies and Applications
            </h2>
            <p
              style={{
                margin: 0,
                color: "#d4d4d8",
                fontSize: "14px",
                lineHeight: 1.6,
                maxWidth: "820px",
              }}
            >
              A structured undergraduate engineering curriculum covering quantum mechanics foundations,
              qubits and Bloch sphere state representations, quantum gates, decoherence, error
              correction, and superconducting, trapped-ion, and photonic quantum hardware platforms.
            </p>
          </div>

          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link to="/help-desk" className="btn btn-secondary">
              AI Help Desk ✨
            </Link>
            {allCompleted && (
              <Link to="/certificate" className="btn">
                View Certificate 🎓
              </Link>
            )}
          </div>
        </div>

        <div
          style={{
            marginTop: "12px",
            paddingTop: "12px",
            borderTop: "1px solid rgba(255,255,255,0.08)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            fontSize: "13px",
          }}
        >
          <span style={{ color: "#a1a1aa" }}>
            Course Coordinator & HOD: <strong style={{ color: "#ffffff" }}>Dr. Kante Murali</strong>
          </span>

          <span style={{ color: "#eab308", fontWeight: 700 }}>
            Progress: {completedCount} / {modules.length || 3} Modules Completed
          </span>
        </div>
      </div>

      {error && <div className="error-text">{error}</div>}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "14px",
          flexWrap: "wrap",
          gap: "8px",
        }}
      >
        <h3 style={{ margin: 0, color: "#ffffff" }}>Syllabus Modules</h3>
        <span style={{ fontSize: "13px", color: "#a1a1aa" }}>
          Score 80% or higher on each module quiz to unlock your Certificate
        </span>
      </div>

      {loading ? (
        <div className="card" style={{ color: "#a1a1aa" }}>
          Loading course modules...
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {modules.map((mod, idx) => {
            const completed = isModuleCompleted(mod);

            return (
              <div
                key={mod.id}
                className="card"
                style={{
                  marginBottom: 0,
                  borderColor: completed
                    ? "rgba(34, 197, 94, 0.45)"
                    : "rgba(255, 255, 255, 0.1)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ flex: 1, minWidth: "240px" }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        marginBottom: "6px",
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: 700,
                          color: "#eab308",
                        }}
                      >
                        UNIT {idx + 1}
                      </span>
                      {completed ? (
                        <span className="badge badge-green">Completed ✓</span>
                      ) : (
                        <span className="badge">Available</span>
                      )}
                    </div>

                    <h3 style={{ margin: "0 0 6px 0", color: "#ffffff" }}>
                      {mod.title}
                    </h3>

                    {mod.description && (
                      <p
                        style={{
                          margin: 0,
                          fontSize: "14px",
                          color: "#a1a1aa",
                          lineHeight: 1.5,
                        }}
                      >
                        {mod.description}
                      </p>
                    )}
                  </div>

                  <div>
                    <Link to={`/modules/${mod.id}`} className="btn">
                      {completed ? "Review Module" : "Open Module →"}
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Certificate Unlock Banner After All Modules */}
      {!loading && allCompleted && (
        <div
          className="card"
          style={{
            marginTop: "22px",
            borderColor: "rgba(234, 179, 8, 0.65)",
            background:
              "linear-gradient(135deg, rgba(234,179,8,0.14), rgba(24,24,27,0.95))",
            textAlign: "center",
            padding: "24px",
          }}
        >
          <div
            style={{
              fontSize: "12px",
              fontWeight: 700,
              color: "#eab308",
              letterSpacing: "1px",
              marginBottom: "6px",
            }}
          >
            ALL MODULES COMPLETED • CERTIFICATE UNLOCKED
          </div>
          <h3 style={{ margin: "0 0 8px 0", color: "#ffffff" }}>
            Your Official Certificate of Achievement is Ready
          </h3>
          <p style={{ margin: "0 0 16px 0", color: "#a1a1aa", fontSize: "14px" }}>
            Signed by Dr. Kante Murali, HOD • Dept. of ECE, Narayana Engineering College, Nellore
          </p>
          <Link to="/certificate" className="btn">
            Open & Download Certificate 🎓
          </Link>
        </div>
      )}
    </div>
  );
}