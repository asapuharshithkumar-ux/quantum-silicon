import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

const CACHE_KEY = "qs_modules_cache";

export default function Modules({ profile }) {
  const [modules, setModules] = useState(() => {
    try {
      const saved = sessionStorage.getItem(CACHE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(() => !sessionStorage.getItem(CACHE_KEY));
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    apiRequest("/modules/")
      .then((data) => {
        if (!active) return;
        setModules(data);
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify(data));
        } catch {
          // Ignore storage quota errors
        }
      })
      .catch((err) => {
        if (active && modules.length === 0) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loading && modules.length === 0) {
    return (
      <div className="container">
        <div className="modules-hero" style={{ opacity: 0.7 }}>
          <div>
            <div style={{ fontSize: "12px", color: "#eab308", fontWeight: 700 }}>
              QUANTUM SILICON • SYLLABUS
            </div>
            <h2 style={{ margin: "6px 0", color: "#ffffff" }}>Loading curriculum modules...</h2>
          </div>
        </div>
      </div>
    );
  }

  const totalVideos = modules.reduce((acc, m) => acc + (m.total_videos || 0), 0);
  const completedVideos = modules.reduce((acc, m) => acc + (m.completed_videos || 0), 0);
  const unlockedQuizzes = modules.filter((m) => m.quiz_unlocked).length;
  const overallPercent = totalVideos > 0 ? Math.round((completedVideos / totalVideos) * 100) : 0;

  return (
    <div className="container">
      {/* Header Banner */}
      <div className="modules-hero">
        <div>
          <div style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "1px", color: "#eab308", fontWeight: 700 }}>
            B.Tech ECE • Quantum Technology
          </div>
          <h2 style={{ margin: "6px 0 6px 0", fontSize: "26px", color: "#ffffff" }}>
            Welcome{profile?.full_name ? `, ${profile.full_name}` : ""}
          </h2>
          <p style={{ margin: 0, color: "#d4d4d8", fontSize: "14px" }}>
            {profile?.roll_number ? `Roll No: ${profile.roll_number} • ` : ""}
            Complete module lectures to unlock assessments and ask unit-grounded doubts via AI Help Desk.
          </p>
        </div>

        <Link to="/help-desk" className="btn btn-success">
          Open AI Help Desk →
        </Link>
      </div>

      {/* Overview Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Curriculum Modules</div>
          <div className="stat-value">{modules.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Lectures Completed</div>
          <div className="stat-value">
            {completedVideos}{" "}
            <span style={{ fontSize: "15px", color: "#a1a1aa", fontWeight: 500 }}>
              / {totalVideos} ({overallPercent}%)
            </span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Assessments Unlocked</div>
          <div className="stat-value">
            {unlockedQuizzes}{" "}
            <span style={{ fontSize: "15px", color: "#a1a1aa", fontWeight: 500 }}>
              / {modules.length}
            </span>
          </div>
        </div>
      </div>

      {error && <div className="error-text">{error}</div>}

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
        <h3 style={{ margin: 0, fontSize: "19px", color: "#ffffff" }}>Course Syllabus Modules</h3>
        <span style={{ fontSize: "13px", color: "#a1a1aa" }}>
          Sequential video completion unlocks module quizzes
        </span>
      </div>

      {/* Module Cards Grid */}
      <div className="modules-grid">
        {modules.map((mod, idx) => {
          const pct = mod.total_videos > 0 ? Math.round((mod.completed_videos / mod.total_videos) * 100) : 0;
          const isComplete = mod.quiz_unlocked;

          return (
            <div key={mod.id} className="module-card">
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                  <span style={{ fontSize: "12px", fontWeight: 800, color: "#eab308", letterSpacing: "0.8px" }}>
                    MODULE {String(mod.order_index || idx + 1).padStart(2, "0")}
                  </span>
                  <span className={`badge ${isComplete ? "badge-green" : "badge-amber"}`}>
                    {isComplete ? "Completed ✓" : pct > 0 ? "In Progress" : "Not Started"}
                  </span>
                </div>

                <h3 style={{ margin: "0 0 8px 0", fontSize: "18px", color: "#ffffff" }}>{mod.title}</h3>
                <p style={{ color: "#a1a1aa", fontSize: "14px", lineHeight: 1.55, marginTop: 0, marginBottom: "18px" }}>
                  {mod.description}
                </p>
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: 600, color: "#d4d4d8" }}>
                  <span>Lecture Progress</span>
                  <span>
                    {mod.completed_videos}/{mod.total_videos} Videos ({pct}%)
                  </span>
                </div>
                <div className="progress-track">
                  <div
                    className={`progress-fill ${isComplete ? "complete" : ""}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <Link to={`/modules/${mod.id}`} className="btn">
                    Open Lesson
                  </Link>

                  {isComplete ? (
                    <Link to={`/modules/${mod.id}/quiz`} className="btn btn-success">
                      Take Quiz →
                    </Link>
                  ) : (
                    <button className="btn" disabled title="Watch all module videos first">
                      Quiz Locked
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}