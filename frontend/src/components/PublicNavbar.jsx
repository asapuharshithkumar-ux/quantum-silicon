import { Link, useLocation } from "react-router-dom";

export default function PublicNavbar({ profile }) {
  const location = useLocation();
  const isActive = (path) =>
    location.pathname === path ? "pub-nav-link active" : "pub-nav-link";

  return (
    <header className="pub-navbar">
      <Link to="/" className="pub-brand">
        <span className="pub-brand-code">QS</span>
        <span className="pub-brand-divider" />
        <span className="pub-brand-sub">
          QUANTUM SILICON &amp;
          <br />
          ECE STEM EDUCATION
        </span>
      </Link>

      <nav className="pub-nav-menu">
        <Link to="/" className={isActive("/")}>
          Home
        </Link>
        <Link to="/learn" className={isActive("/learn")}>
          Learn
        </Link>
        <Link to="/community" className={isActive("/community")}>
          Community
        </Link>
        <Link to="/institutions" className={isActive("/institutions")}>
          For Institutions
        </Link>
        <Link to="/about" className={isActive("/about")}>
          About
        </Link>

        {profile ? (
          <Link
            to={profile.role === "hod" ? "/hod" : "/modules"}
            className="pub-enroll-btn"
          >
            Open Portal
          </Link>
        ) : (
          <Link to="/login" className="pub-enroll-btn">
            Enroll now
          </Link>
        )}
      </nav>
    </header>
  );
}