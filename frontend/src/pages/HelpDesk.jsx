import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import ChatBox from "../components/ChatBox";

export default function HelpDesk() {
  const [modules, setModules] = useState([]);
  const [selectedModuleId, setSelectedModuleId] = useState("");
  const [doubts, setDoubts] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    async function init() {
      try {
        const [mods, allDoubts] = await Promise.all([
          apiRequest("/modules/"),
          apiRequest("/doubts/"),
        ]);
        setModules(mods);
        if (mods.length > 0) setSelectedModuleId(mods[0].id);
        setDoubts(allDoubts);
      } catch (err) {
        setError(err.message);
      }
    }
    init();
  }, []);

  return (
    <div className="container">
      <h2>Student AI Help Desk</h2>
      {error && <p className="error-text">{error}</p>}

      <div className="card">
        <label>Select Module for Context</label>
        <select
          className="select"
          value={selectedModuleId}
          onChange={(e) => setSelectedModuleId(e.target.value)}
        >
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </select>
      </div>

      {selectedModuleId && (
        <ChatBox
          moduleId={selectedModuleId}
          doubts={doubts}
          onDoubtCreated={(newDoubt) => setDoubts((prev) => [newDoubt, ...prev])}
          onDoubtEscalated={(updated) =>
            setDoubts((prev) => prev.map((d) => (d.id === updated.id ? updated : d)))
          }
        />
      )}
    </div>
  );
}