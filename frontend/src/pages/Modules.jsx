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

function getStoredSet(key) {
  try {
    const raw = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

function getPassedModuleIds(attemptsPayload, progressPayload) {
  const passedIds = getStoredSet("passed_modules");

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

  return passedIds;
}

export default function Modules({ profile }) {
  const [modules, setModules] = useState([]);
  const [viewedIds, setViewedIds] = useState(new Set());
  const [passedIds, setPassedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadModulesAndProgress() {
      setLoading(true);
      setError("");
      try {
        const [modsRes, attemptsA, attemptsB, progressA, progressB] =
          await Promise.all([
            apiRequest("/modules/"),
            apiRequest("/quiz/my-attempts").catch(() => []),
            apiRequest("/quiz/attempts").catch(() => []),
            apiRequest("/modules/progress").catch(() => null),
            apiRequest("/progress").catch(() => null),
          ]);
        if (!active) return;

        const modList = normalizeList(modsRes);
        const viewedSet = getStoredSet("viewed_modules");
        const quizPassedSet = getPassedModuleIds(
          [...normalizeList(attemptsA), ...normalizeList(attemptsB)],
          progressA || progressB
        );

        modList.forEach((m) => {
          if (m?.is_viewed || m?.viewed) {
            viewedSet.add(String(m.id));
          }
          if (m?.is_completed || m?.completed || m?.passed) {
            quizPassedSet.add(String(m.id));
            viewedSet.add(String(m.id));
          }
        });

        setModules(modList);
        setViewedIds(viewedSet);
        setPassedIds(quizPassedSet);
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

  const isModuleCompleted = (id) =>
    viewedIds.has(String(id)) && passedIds.has(String(id));

  const totalCount = modules.length;
  const completedCount = modules.filter((m) => isModuleCompleted(m.id)).length;
  const allCompleted = totalCount > 0 && completedCount === totalCount;

  if (loading) {
    return (
      <div className="container">
        <div className="card" style={{ color: "#a1a1aa" }}>
          Loading course modules...
        </div>
      </div>
    );
  }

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
            DEPARTMENT OF ECE • QUANTUM SILICON CURRICULUM
          </span>
          <h2 style={{ margin: "4px 0 0 0", color: "#ffffff" }}>
            Course Modules ({completedCount}/{totalCount} Completed)
          </h2>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          {allCompleted && (
            <Link to="/certificate" className="btn">
              View Certificate 🎓
            </Link>
          )}
          <Link to="/help-desk" className="btn btn-secondary">
            Ask AI Help Desk
          </Link>
        </div>
      </div>

      {error && <div className="error-text">{error}</div>}

      {allCompleted && (
        <div
          className="card"
          style={{
            marginBottom: "20px",
            borderColor: "rgba(234, 179, 8, 0.55)",
            background: "rgba(234, 179, 8, 0.08)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "14px",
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
              ALL {totalCount} MODULES COMPLETED ✓
            </span>
            <h3 style={{ margin: "4px 0", color: "#ffffff" }}>
              Congratulations{profile?.full_name ? `, ${profile.full_name}` : ""}! Your Certificate is Ready
            </h3>
            <p style={{ margin: 0, color: "#d4d4d8", fontSize: "13.5px" }}>
              You have viewed all lectures and passed every quiz. Open your official Certificate of Achievement to download it as a PDF.
            </p>
          </div>
          <Link to="/certificate" className="btn">
            Open Certificate 🎓
          </Link>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
          gap: "18px",
        }}
      >
        {modules.map((mod, idx) => {
          const isViewed = viewedIds.has(String(mod.id));
          const isQuizPassed = passedIds.has(String(mod.id));
          const isDone = isViewed && isQuizPassed;

          return (
            <div
              key={mod.id}
              className="card"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                borderColor: isDone
                  ? "rgba(34, 197, 94, 0.45)"
                  : "rgba(255, 255, 255, 0.08)",
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "10px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "12px",
                      fontWeight: 700,
                      color: "#eab308",
                      letterSpacing: "0.7px",
                    }}
                  >
                    UNIT {mod.unit_number || mod.order_index || idx + 1}
                  </span>
                  <span className={isDone ? "badge badge-green" : "badge"}>
                    {isDone
                      ? "Completed ✓"
                      : isViewed
                      ? "Viewed • Quiz Pending"
                      : "Not Viewed"}
                  </span>
                </div>

                <h3 style={{ margin: "0 0 8px 0", color: "#ffffff" }}>
                  {mod.title}
                </h3>
                <p style={{ color: "#a1a1aa", fontSize: "14px", marginTop: 0 }}>
                  {mod.description}
                </p>
              </div>

              <div
                style={{
                  marginTop: "16px",
                  display: "flex",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <Link to={`/modules/${mod.id}`} className="btn">
                  {isDone ? "Review Module" : isViewed ? "Rewatch Lecture" : "Start Module"}
                </Link>
                {isViewed && (
                  <Link
                    to={`/modules/${mod.id}/quiz`}
                    className="btn btn-secondary"
                  >
                    {isQuizPassed ? "Retake Quiz" : "Take Quiz"}
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}