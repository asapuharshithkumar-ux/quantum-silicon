import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { DilutionRefrigeratorArt } from "../components/QuantumArtwork";

export default function Login({ onLoginSuccess, errorMessage, defaultMode = "signin" }) {
  const [authMode, setAuthMode] = useState(defaultMode);
  const [signInMethod, setSignInMethod] = useState("otp");
  const [portalRole, setPortalRole] = useState("student");

  const [fullName, setFullName] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otpStep, setOtpStep] = useState(false);
  const [otpType, setOtpType] = useState("email");
  const [pendingEmail, setPendingEmail] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [resendTimer, setResendTimer] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  useEffect(() => {
    setAuthMode(defaultMode);
    setOtpStep(false);
    setOtpCode("");
    setError("");
    setInfoMessage("");
  }, [defaultMode]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = setInterval(() => {
      setResendTimer((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendTimer]);

  function resetMessages() {
    setError("");
    setInfoMessage("");
  }

  function switchAuthMode(mode) {
    setAuthMode(mode);
    setOtpStep(false);
    setOtpCode("");
    resetMessages();
  }

  async function handleRegister(e) {
    e.preventDefault();
    setLoading(true);
    resetMessages();

    try {
      const cleanEmail = identifier.trim().toLowerCase();
      const cleanName = fullName.trim();
      const cleanRoll = rollNumber.trim().toUpperCase();

      if (!cleanEmail.includes("@")) {
        setError("Please enter a valid Gmail or institutional email address.");
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
            roll_number: cleanRoll,
            role: "student",
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data?.session) {
        await onLoginSuccess();
        return;
      }

      setPendingEmail(cleanEmail);
      setOtpType("signup");
      setOtpStep(true);
      setResendTimer(45);
      setInfoMessage(`An 8-digit registration OTP has been sent to ${cleanEmail}.`);
    } catch (err) {
      setError(err.message || "Registration failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignIn(e) {
    e.preventDefault();
    setLoading(true);
    resetMessages();

    try {
      const trimmed = identifier.trim();

      if (signInMethod === "otp") {
        const cleanEmail = trimmed.toLowerCase();
        if (!cleanEmail.includes("@")) {
          setError("Enter your registered Gmail address to receive an 8-digit OTP.");
          return;
        }

        const { error: otpError } = await supabase.auth.signInWithOtp({
          email: cleanEmail,
          options: { shouldCreateUser: false },
        });

        if (otpError) {
          setError(
            otpError.message.toLowerCase().includes("signups not allowed")
              ? "This email is not registered yet. Click Register (Gmail OTP) above first."
              : otpError.message
          );
          return;
        }

        setPendingEmail(cleanEmail);
        setOtpType("email");
        setOtpStep(true);
        setResendTimer(45);
        setInfoMessage(`An 8-digit sign-in OTP has been sent to ${cleanEmail}.`);
        return;
      }

      const email = trimmed.includes("@") ? trimmed : `${trimmed.toLowerCase()}@nec.edu`;
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      await onLoginSuccess();
    } catch (err) {
      setError(err.message || "Unable to connect to authentication server.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e) {
    e.preventDefault();
    setLoading(true);
    resetMessages();

    try {
      const token = otpCode.replace(/\s+/g, "");
      if (token.length !== 8) {
        setError("Please enter the complete 8-digit OTP from your Gmail.");
        return;
      }

      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: pendingEmail,
        token,
        type: otpType,
      });

      if (verifyError) {
        setError(verifyError.message);
        return;
      }

      await onLoginSuccess();
    } catch (err) {
      setError(err.message || "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  }

  async function handleResendOtp() {
    if (resendTimer > 0 || !pendingEmail) return;
    setLoading(true);
    resetMessages();

    try {
      if (otpType === "signup") {
        const { error: resendErr } = await supabase.auth.resend({
          type: "signup",
          email: pendingEmail,
        });
        if (resendErr) throw resendErr;
      } else {
        const { error: resendErr } = await supabase.auth.signInWithOtp({
          email: pendingEmail,
          options: { shouldCreateUser: false },
        });
        if (resendErr) throw resendErr;
      }

      setResendTimer(45);
      setInfoMessage(`A fresh 8-digit OTP was sent to ${pendingEmail}.`);
    } catch (err) {
      setError(err.message || "Unable to resend OTP right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page-dark">
      <div className="login-hero-dark">
        <div>
          <Link to="/" className="pub-text-link" style={{ fontSize: "14px" }}>
            ← Back to Quantum Silicon Home
          </Link>

          <div style={{ marginTop: "24px" }}>
            <div className="pub-ket-formula">|ψ⟩ = α|0⟩ + β|1⟩</div>
            <h1 style={{ fontSize: "34px", color: "#ffffff", margin: "8px 0" }}>
              Quantum Silicon
              <span style={{ display: "block", color: "#eab308" }}>Academic Portal</span>
            </h1>
            <p style={{ color: "#94a3b8", fontSize: "14px", maxWidth: "420px" }}>
              Narayana Engineering College — Department of Electronics &amp; Communication Engineering
            </p>
          </div>
        </div>

        <div style={{ maxWidth: "240px", margin: "10px auto" }}>
          <DilutionRefrigeratorArt />
        </div>
      </div>

      <div className="login-form-dark-side">
        <div className="login-box-dark">
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
            <span className="pub-partner-mark">QS</span>
            <span style={{ fontWeight: 700, fontSize: "18px", color: "#ffffff" }}>
              {otpStep
                ? "Verify Gmail OTP"
                : authMode === "register"
                ? "Student Registration"
                : "Sign In to Portal"}
            </span>
          </div>

          <p style={{ color: "#94a3b8", fontSize: "13px", marginTop: 0, marginBottom: "18px" }}>
            {otpStep
              ? `Enter the 8-digit verification code sent to ${pendingEmail}`
              : authMode === "register"
              ? "Register with your Gmail to verify your account via 8-digit OTP"
              : "Sign in using 8-digit Gmail OTP or your academic password"}
          </p>

          {!otpStep && (
            <div className="role-switcher-dark">
              <button
                type="button"
                className={`role-tab-dark ${authMode === "signin" ? "active" : ""}`}
                onClick={() => switchAuthMode("signin")}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`role-tab-dark ${authMode === "register" ? "active" : ""}`}
                onClick={() => switchAuthMode("register")}
              >
                Register (Gmail OTP)
              </button>
            </div>
          )}

          {infoMessage && <div className="info-banner-dark">{infoMessage}</div>}
          {(error || errorMessage) && <div className="error-text">{error || errorMessage}</div>}

          {otpStep ? (
            <form onSubmit={handleVerifyOtp}>
              <label style={{ fontSize: "13px", fontWeight: 600, color: "#cbd5e1" }}>
                8-Digit Gmail OTP
              </label>
              <input
                className="input-dark otp-code-input"
                type="text"
                inputMode="numeric"
                maxLength={8}
                placeholder="00000000"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                required
                autoFocus
              />

              <button
                className="pub-cta-purple"
                type="submit"
                style={{ width: "100%", border: "none", cursor: "pointer", fontSize: "15px" }}
                disabled={loading || otpCode.length !== 8}
              >
                {loading ? "Verifying OTP..." : "Verify & Continue"}
              </button>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginTop: "16px",
                  fontSize: "13px",
                }}
              >
                <button
                  type="button"
                  className="link-btn-dark"
                  onClick={() => {
                    setOtpStep(false);
                    setOtpCode("");
                    resetMessages();
                  }}
                >
                  ← Change Email
                </button>

                <button
                  type="button"
                  className="link-btn-dark"
                  disabled={resendTimer > 0 || loading}
                  onClick={handleResendOtp}
                >
                  {resendTimer > 0 ? `Resend OTP in ${resendTimer}s` : "Resend OTP"}
                </button>
              </div>
            </form>
          ) : authMode === "register" ? (
            <form onSubmit={handleRegister}>
              <label style={{ fontSize: "13px", fontWeight: 600, color: "#cbd5e1" }}>
                Full Name
              </label>
              <input
                className="input-dark"
                type="text"
                placeholder="e.g. Asapu Harshith Kumar"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />

              <label style={{ fontSize: "13px", fontWeight: 600, color: "#cbd5e1" }}>
                University Roll Number
              </label>
              <input
                className="input-dark"
                type="text"
                placeholder="e.g. 25715A4302"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                required
              />

              <label style={{ fontSize: "13px", fontWeight: 600, color: "#cbd5e1" }}>
                Gmail Address (for 8-Digit OTP)
              </label>
              <input
                className="input-dark"
                type="email"
                placeholder="e.g. yourname@gmail.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />

              <label style={{ fontSize: "13px", fontWeight: 600, color: "#cbd5e1" }}>
                Create Password (min. 6 characters)
              </label>
              <div className="password-field">
                <input
                  className="input-dark"
                  type={showPassword ? "text" : "password"}
                  placeholder="Create a strong password"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{ paddingRight: "60px" }}
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <button
                className="pub-cta-purple"
                type="submit"
                style={{ width: "100%", border: "none", cursor: "pointer", fontSize: "15px" }}
                disabled={loading}
              >
                {loading ? "Sending Gmail OTP..." : "Send 8-Digit Verification OTP"}
              </button>

              <p style={{ textAlign: "center", fontSize: "13px", color: "#94a3b8", marginTop: "14px", marginBottom: 0 }}>
                Already registered?{" "}
                <button type="button" className="link-btn-dark" onClick={() => switchAuthMode("signin")}>
                  Sign In here
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleSignIn}>
              <div className="method-pill-row">
                <button
                  type="button"
                  className={`method-pill ${signInMethod === "otp" ? "active" : ""}`}
                  onClick={() => {
                    setSignInMethod("otp");
                    resetMessages();
                  }}
                >
                  Gmail OTP Sign In
                </button>
                <button
                  type="button"
                  className={`method-pill ${signInMethod === "password" ? "active" : ""}`}
                  onClick={() => {
                    setSignInMethod("password");
                    resetMessages();
                  }}
                >
                  Password Sign In
                </button>
              </div>

              {signInMethod === "password" && (
                <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
                  <button
                    type="button"
                    className={`method-pill ${portalRole === "student" ? "active" : ""}`}
                    onClick={() => setPortalRole("student")}
                  >
                    Student
                  </button>
                  <button
                    type="button"
                    className={`method-pill ${portalRole === "hod" ? "active" : ""}`}
                    onClick={() => setPortalRole("hod")}
                  >
                    HOD / Faculty
                  </button>
                </div>
              )}

              <label style={{ fontSize: "13px", fontWeight: 600, color: "#cbd5e1" }}>
                {signInMethod === "otp"
                  ? "Registered Gmail Address"
                  : portalRole === "student"
                  ? "Roll Number or Email"
                  : "HOD / Faculty Email"}
              </label>
              <input
                className="input-dark"
                type={signInMethod === "otp" ? "email" : "text"}
                placeholder={
                  signInMethod === "otp"
                    ? "e.g. yourname@gmail.com"
                    : portalRole === "student"
                    ? "e.g. 25715A4302 or yourname@gmail.com"
                    : "e.g. hod@nec.edu"
                }
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
              />

              {signInMethod === "password" && (
                <>
                  <label style={{ fontSize: "13px", fontWeight: 600, color: "#cbd5e1" }}>
                    Password
                  </label>
                  <div className="password-field">
                    <input
                      className="input-dark"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      style={{ paddingRight: "60px" }}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </>
              )}

              <button
                className="pub-cta-purple"
                type="submit"
                style={{ width: "100%", border: "none", cursor: "pointer", fontSize: "15px" }}
                disabled={loading}
              >
                {loading
                  ? signInMethod === "otp"
                    ? "Sending OTP..."
                    : "Signing in..."
                  : signInMethod === "otp"
                  ? "Send 8-Digit Gmail OTP"
                  : `Sign In as ${portalRole === "hod" ? "HOD" : "Student"}`}
              </button>

              <p style={{ textAlign: "center", fontSize: "13px", color: "#94a3b8", marginTop: "14px", marginBottom: 0 }}>
                New student?{" "}
                <button type="button" className="link-btn-dark" onClick={() => switchAuthMode("register")}>
                  Register with Gmail OTP
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}