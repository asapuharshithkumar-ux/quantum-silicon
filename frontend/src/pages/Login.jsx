import { useState } from "react";
import { supabase } from "../lib/supabase";

export default function Login({ onLoginSuccess }) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const trimmed = identifier.trim();
    const email = trimmed.includes("@") ? trimmed : `${trimmed.toLowerCase()}@nec.edu`;

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setLoading(false);

    if (signInError) {
      setError(signInError.message);
      return;
    }

    onLoginSuccess();
  }

  return (
    <div className="container" style={{ maxWidth: "420px", marginTop: "70px" }}>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Quantum Silicon Sign In</h2>
        <p style={{ color: "#475569", fontSize: "14px" }}>
          Narayana Engineering College — Department of ECE
        </p>

        <form onSubmit={handleSubmit}>
          <label>Roll Number or Email</label>
          <input
            className="input"
            type="text"
            placeholder="e.g. 23471A0401 or hod@nec.edu"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
          />

          <label>Password</label>
          <input
            className="input"
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && <p className="error-text">{error}</p>}

          <button className="btn" type="submit" style={{ width: "100%" }} disabled={loading}>
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>
      </div>
    </div>
  );
}