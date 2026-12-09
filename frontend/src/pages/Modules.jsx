import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../lib/api";

export default function Modules() {
  const [modules, setModules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    apiRequest("/modules/")
      .then(setModules)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="container">Loading modules...</div>;

  return (
    <div className="container">
      <h2>Course Modules</h2>
      {error && <p className="error-text">{error}</p>}

      {modules.map((mod) => (
        <div key={mod.id} className="card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>{mod.title}</h3>
            <span className={`badge ${mod.quiz_unlocked ? "badge-green" : "badge-amber"}`}>
              {mod.completed_videos}/{mod.total_videos} Videos Watched
            </span>
          </div>

          <p style={{ color: "#475569" }}>{mod.description}</p>

          <div style={{ display: "flex", gap: "10px" }}>
            <Link to={`/modules/${mod.id}`} className="btn">
              Open Lesson
            </Link>

            {mod.quiz_unlocked ? (
              <Link to={`/modules/${mod.id}/quiz`} className="btn btn-success">
                Take Module Quiz
              </Link>
            ) : (
              <button className="btn" disabled>
                Quiz Locked (Finish Videos)
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}