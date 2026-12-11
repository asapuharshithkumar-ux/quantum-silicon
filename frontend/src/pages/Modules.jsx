import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

function extractPassedModuleIds(attempts) {
  const passedIds = new Set();
  if (!Array.isArray(attempts)) return passedIds;

  attempts.forEach((a) => {
    const score = Number(a?.score ?? 0);
    const total = Number(a?.total_questions ?? 5);
    const pct =
      a?.percentage != null
        ? Number(a.percentage)
        : total > 0
        ? Math.round((score / total) * 100)
        : 0;
    if (a?.passed === true || pct >= 80) {
      if (a?.module_id != null) passedIds.add(String(a.module_id));
    }
  });
  return passedIds;
}

export default function Modules() {
  const [modules, setModules] = useState([]);
  const [passedIds, setPassedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadModulesAndProgress() {
      setLoading(true);
      setError("");
      try {
        const [modsRes, attemptsRes] = await Promise.all([
          apiRequest("/modules/"),
          apiRequest("/quiz/my-attempts").catch(() => []),
        ]);
        if (!active) return;

        const list = Array.isArray(modsRes) ? modsRes : [];
        setModules(list);
        setPassedIds(extractPassedModuleIds(attemptsRes));
      } catch (err) {
        if (active) setError(err.message || "Failed to load course modules.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadModulesAndProgress();
    return () => {
      active = false;
    };
  }, []);

  const isModuleCompleted = (mod) =>
    Boolean(
      mod?.is_completed ||
        mod?.completed ||
        mod?.passed ||
        passedIds.has(String(mod?.id))
    );

  const completedCount = modules.filter(isModuleCompleted).length;
  const allCompleted = modules.length > 0 && completedCount === modules.length;

  return (
    <div className="container">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "20px",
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
            JNTUA III B.TECH ECE • QUANTUM TECHNOLOGIES
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>Course Modules</h2>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <Link to="/help-desk" className="btn btn-secondary">
            AI Help Desk ✨
          </Link>
          {allCompleted && (
            <Link to="/certificate" className="btn">
              Download Certificate 🎓
            </Link>
          )}
        </div>
      </div>

      {error && <div className="error-text">{error}</div>}

      {/* Course Progress & Certificate Status Card */}
      {!loading && modules.length > 0 && (
        <div
          className="card"
          style={{
            borderColor: allCompleted
              ? "rgba(234, 179, 8, 0.65)"
              : "rgba(255, 255, 255, 0.12)",
            background: allCompleted
              ? "linear-gradient(135deg, rgba(234,179,8,0.14), rgba(24,24,27,0.95))"
              : undefined,
            marginBottom: "20px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "14px",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "12px",
                fontWeight: 700,
                color: allCompleted ? "#eab308" : "#a1a1aa",
                letterSpacing: "0.6px",
                marginBottom: "4px",
              }}
            >
              {allCompleted
                ? "COURSE COMPLETED • CERTIFICATE UNLOCKED"
                : `COURSE PROGRESS: ${completedCount} OF ${modules.length} MODULES PASSED`}
            </div>
            <div style={{ color: "#ffffff", fontSize: "15px", fontWeight: 600 }}>
              {allCompleted
                ? "Congratulations! You have passed all modules and earned your Certificate of Achievement."
                : "Pass every module quiz (80% or higher) to unlock your official Certificate of Achievement."}
            </div>
          </div>

          {allCompleted ? (
            <Link to="/certificate" className="btn">
              View & Download Certificate →
            </Link>
          ) : (
            <span className="badge">
              {completedCount}/{modules.length} Completed
            </span>
          )}
        </div>
      )}

      {loading ? (
        <div className="card" style={{ color: "#a1a1aa" }}>
          Loading course modules...
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {modules.map((mod, idx) => {
            const completed = isModuleCompleted(mod);
            const prevCompleted =
              idx === 0 ? true : isModuleCompleted(modules[idx - 1]);
            const unlocked = Boolean(
              mod?.is_unlocked || mod?.unlocked || completed || prevCompleted
            );

            return (
              <div
                key={mod.id}
                className="card"
                style={{
                  marginBottom: 0,
                  opacity: unlocked ? 1 : 0.65,
                  borderColor: completed
                    ? "rgba(34, 197, 94, 0.4)"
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
                        <span className="badge badge-green">Passed ✓</span>
                      ) : unlocked ? (
                        <span className="badge">Unlocked</span>
                      ) : (
                        <span className="badge">Locked 🔒</span>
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
                    {unlocked ? (
                      <Link to={`/modules/${mod.id}`} className="btn">
                        {completed ? "Review Module" : "Start Module →"}
                      </Link>
                    ) : (
                      <button type="button" className="btn btn-secondary" disabled>
                        Complete Unit {idx} First
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom Certificate Callout After Completing the Last Module */}
      {!loading && allCompleted && (
        <div
          className="card"
          style={{
            marginTop: "22px",
            borderColor: "rgba(234, 179, 8, 0.65)",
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
            ALL MODULES COMPLETED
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