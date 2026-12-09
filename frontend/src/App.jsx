import { useEffect, useState, useCallback } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { supabase } from "./lib/supabase";
import { apiRequest } from "./lib/api";
import Login from "./pages/Login";
import Modules from "./pages/Modules";
import Lesson from "./pages/Lesson";
import Quiz from "./pages/Quiz";
import HelpDesk from "./pages/HelpDesk";
import HodDashboard from "./pages/HodDashboard";

export default function App() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchProfile = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      setProfile(null);
      setLoading(false);
      return;
    }

    try {
      const me = await apiRequest("/me");
      setProfile(me);
    } catch {
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      fetchProfile();
    });
    return () => subscription.unsubscribe();
  }, [fetchProfile]);

  async function handleLogout() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  if (loading) return <div className="container">Loading Quantum Silicon...</div>;

  return (
    <BrowserRouter>
      {profile && (
        <nav className="navbar">
          <div>
            <strong style={{ marginRight: "24px", color: "#38bdf8" }}>Quantum Silicon</strong>
            {profile.role === "hod" ? (
              <>
                <Link to="/hod">HOD Dashboard</Link>
                <Link to="/modules">Preview Modules</Link>
              </>
            ) : (
              <>
                <Link to="/modules">Modules</Link>
                <Link to="/help-desk">AI Help Desk</Link>
              </>
            )}
          </div>

          <div>
            <span style={{ marginRight: "14px", fontSize: "14px", color: "#cbd5e1" }}>
              {profile.full_name} ({profile.role.toUpperCase()})
            </span>
            <button className="btn btn-secondary" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </nav>
      )}

      <Routes>
        <Route
          path="/login"
          element={
            profile ? (
              <Navigate to={profile.role === "hod" ? "/hod" : "/modules"} replace />
            ) : (
              <Login onLoginSuccess={fetchProfile} />
            )
          }
        />

        <Route
          path="/modules"
          element={profile ? <Modules /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/modules/:moduleId"
          element={profile ? <Lesson /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/modules/:moduleId/quiz"
          element={profile ? <Quiz /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/help-desk"
          element={profile ? <HelpDesk /> : <Navigate to="/login" replace />}
        />
        <Route
          path="/hod"
          element={
            profile?.role === "hod" ? <HodDashboard /> : <Navigate to="/login" replace />
          }
        />
        <Route
          path="*"
          element={
            <Navigate
              to={profile ? (profile.role === "hod" ? "/hod" : "/modules") : "/login"}
              replace
            />
          }
        />
      </Routes>
    </BrowserRouter>
  );
}