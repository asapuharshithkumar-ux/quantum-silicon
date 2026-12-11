import { useEffect, useState, useCallback } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation } from "react-router-dom";
import { supabase } from "./lib/supabase";
import { apiRequest } from "./lib/api";
import Home from "./pages/Home";
import { LearnPage, CommunityPage, InstitutionsPage, AboutPage } from "./pages/PublicPages";
import Login from "./pages/Login";
import Modules from "./pages/Modules";
import Lesson from "./pages/Lesson";
import Quiz from "./pages/Quiz";
import HelpDesk from "./pages/HelpDesk";
import HodDashboard from "./pages/HodDashboard";
import Certificate from "./pages/Certificate";
import ModuleDetail from "./pages/ModuleDetail";

// Inside <Routes>:

<Route path="/modules" element={<Modules />} />
<Route path="/modules/:id" element={<ModuleDetail />} />
<Route path="/certificate" element={<Certificate />} />


function AppNavbar({ profile, onLogout }) {
  const location = useLocation();
  const isActive = (path) => (location.pathname.startsWith(path) ? "nav-link active" : "nav-link");

  return (
    <nav className="navbar">
      <div className="nav-left">
        <Link to="/" className="nav-brand">
          <span className="nav-logo-badge">QS</span>
          <div>
            <div style={{ fontWeight: 700, fontSize: "15px", lineHeight: 1.1 }}>Quantum Silicon</div>
            <div style={{ fontSize: "11px", color: "#94a3b8" }}>NEC • Dept. of ECE</div>
          </div>
        </Link>

        <div className="nav-links">
          <Link to="/" className="nav-link">
            Home
          </Link>
          {profile.role === "hod" ? (
            <>
              <Link to="/hod" className={isActive("/hod")}>
                HOD Dashboard
              </Link>
              <Link to="/modules" className={isActive("/modules")}>
                Course Modules
              </Link>
            </>
          ) : (
            <>
              <Link to="/modules" className={isActive("/modules")}>
                Course Modules
              </Link>
              <Link to="/help-desk" className={isActive("/help-desk")}>
                AI Help Desk
              </Link>
            </>
          )}
        </div>
      </div>

      <div className="nav-right">
        <div className="user-pill">
          <span>{profile.full_name}</span>
          <span
            style={{
              background: "#eab308",
              padding: "2px 8px",
              borderRadius: "999px",
              fontSize: "11px",
              fontWeight: 700,
              color: "#121212",
            }}
          >
            {profile.role.toUpperCase()}
          </span>
        </div>
        <button
          className="btn btn-secondary"
          style={{ padding: "7px 14px", fontSize: "13px" }}
          onClick={onLogout}
        >
          Sign Out
        </button>
      </div>
    </nav>
  );
}

export default function App() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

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
      setAuthError("");
      const me = await apiRequest("/me");
      setProfile(me);
    } catch (err) {
      setAuthError(err.message || "Unable to reach backend server");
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

  if (loading) {
    return (
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", height: "100vh", background: "#121212", color: "#eab308" }}>
        Loading Quantum Silicon...
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/certificate" element={<Certificate />} />
        <Route path="/" element={<Home profile={profile} />} />
        <Route path="/learn" element={<LearnPage profile={profile} />} />
        <Route path="/community" element={<CommunityPage profile={profile} />} />
        <Route path="/institutions" element={<InstitutionsPage profile={profile} />} />
        <Route path="/about" element={<AboutPage profile={profile} />} />
<Route path="/modules" element={<Modules />} />
<Route path="/modules/:id" element={<ModuleDetail />} />
<Route path="/certificate" element={<Certificate />} />
        <Route
          path="/login"
          element={
            profile ? (
              <Navigate to={profile.role === "hod" ? "/hod" : "/modules"} replace />
            ) : (
              <Login onLoginSuccess={fetchProfile} errorMessage={authError} defaultMode="signin" />
            )
          }
        />
        <Route
          path="/register"
          element={
            profile ? (
              <Navigate to={profile.role === "hod" ? "/hod" : "/modules"} replace />
            ) : (
              <Login onLoginSuccess={fetchProfile} errorMessage={authError} defaultMode="register" />
            )
          }
        />

        <Route
          path="/modules"
          element={
            profile ? (
              <>
                <AppNavbar profile={profile} onLogout={handleLogout} />
                <Modules profile={profile} />
              </>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/modules/:moduleId"
          element={
            profile ? (
              <>
                <AppNavbar profile={profile} onLogout={handleLogout} />
                <Lesson />
              </>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/modules/:moduleId/quiz"
          element={
            profile ? (
              <>
                <AppNavbar profile={profile} onLogout={handleLogout} />
                <Quiz profile={profile} />
              </>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/help-desk"
          element={
            profile ? (
              <>
                <AppNavbar profile={profile} onLogout={handleLogout} />
                <HelpDesk />
              </>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/hod"
          element={
            profile?.role === "hod" ? (
              <>
                <AppNavbar profile={profile} onLogout={handleLogout} />
                <HodDashboard />
              </>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />

      </Routes>
    </BrowserRouter>
  );
}