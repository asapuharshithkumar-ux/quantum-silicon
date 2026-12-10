import { Link } from "react-router-dom";
import PublicNavbar from "../components/PublicNavbar";
import {
  DilutionRefrigeratorArt,
  BlochSphereArt,
  QuantumCircuitArt,
} from "../components/QuantumArtwork";

export default function Home({ profile }) {
  return (
    <div className="pub-shell">
      <PublicNavbar profile={profile} />

      {/* Main Hero Section */}
      <section className="pub-hero">
        <div className="pub-hero-grid">
          {/* Left Hardware Visual */}
          <div className="pub-hero-art">
            <DilutionRefrigeratorArt />
          </div>

          {/* Right Headline & CTA */}
          <div className="pub-hero-copy">
            <div className="pub-ket-formula">|ψ⟩ = α|0⟩ + β|1⟩</div>

            <h1 className="pub-hero-title">
              Discover Quantum.
              <span className="pub-hero-title-gold">Train for the Future.</span>
            </h1>

            <p className="pub-hero-subtitle">
              Hardware-agnostic. Syllabus-aligned. Certification-ready. The path
              from quantum curiosity to quantum capability at Narayana Engineering
              College.
            </p>

            <div className="pub-hero-actions">
              <Link
                to={profile ? "/modules" : "/login"}
                className="pub-cta-purple"
              >
                Get Certified
              </Link>
              <Link to="/learn" className="pub-cta-outline">
                Explore Syllabus
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom-Right Institutional Attribution */}
        <div className="pub-hero-footer">
          <div className="pub-partner-mark">QS</div>
          <div style={{ fontSize: "12px", color: "#cbd5e1", lineHeight: 1.45 }}>
            <div>Powered by Quantum Silicon.</div>
            <div style={{ color: "#94a3b8" }}>
              Department of ECE • Narayana Engineering College, Nellore.
            </div>
          </div>
        </div>
      </section>

      {/* Platform Highlights Section */}
      <section className="pub-section">
        <div className="pub-section-header">
          <span className="pub-eyebrow">WHY QUANTUM SILICON</span>
          <h2>Built for Engineering Students &amp; Faculty Governance</h2>
        </div>

        <div className="pub-cards-grid">
          <div className="pub-dark-card">
            <div className="pub-card-num">01</div>
            <h3>Cryogenic &amp; Qubit Fundamentals</h3>
            <p>
              Progress from classical blackbody radiation and Planck quantization
              to Bloch sphere state vectors and multi-qubit entanglement.
            </p>
            <div style={{ marginTop: "16px", display: "flex", justifyContent: "center" }}>
              <BlochSphereArt />
            </div>
          </div>

          <div className="pub-dark-card">
            <div className="pub-card-num">02</div>
            <h3>Citation-Backed RAG AI Help Desk</h3>
            <p>
              Ask technical doubts directly from unit notes. Gemini retrieves
              verified syllabus excerpts with exact PDF page numbers—never
              hallucinated answers.
            </p>
            <div style={{ marginTop: "24px" }}>
              <QuantumCircuitArt />
            </div>
          </div>

          <div className="pub-dark-card">
            <div className="pub-card-num">03</div>
            <h3>Direct HOD Escalation &amp; Quizzes</h3>
            <p>
              Sequential lecture completion unlocks verified assessments, while
              complex doubts escalate directly to the Head of Department with
              instant alerts.
            </p>
            <div style={{ marginTop: "24px" }}>
              <Link to="/institutions" className="pub-text-link">
                See Institutional Workflow →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}