import { useState, useEffect, useRef } from "react";
import { supabase } from "../lib/supabaseClient";
import { useNavigate } from "react-router-dom";
import { Mail, Lock, AlertOctagon, Settings, ArrowRight } from "lucide-react";
import CncScene from "./CncScene";
import styles from "./AdminLogin.module.css";

export default function AdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mounted, setMounted] = useState(false);
  const navigate = useNavigate();
  const panelRef = useRef(null);

  // Triggers the "system boot" mechanical sequence
  useEffect(() => {
    setMounted(true);
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email,
          password,
        });

      if (signInError) throw signInError;

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();

      if (profile?.role === "ADMIN") {
        navigate("/admin/dashboard");
      } else {
        navigate("/user/dashboard");
      }
    } catch (err) {
      await supabase.auth.signOut();
      setError(err.message || "Access denied. Check credentials.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.stage}>
        <CncScene panelRef={panelRef} />
        <div className={styles.stageText}>
          <p className={styles.stageTitle}>
            Precision tooling, precisely quoted.
          </p>
          <p className={styles.stageNote}>
            Quotations for cutting tools, inserts and holders
          </p>
        </div>
      </div>

      <main className={styles.panel} ref={panelRef}>
        <div className={`${styles.card} ${mounted ? styles.cardVisible : ""}`}>
          <div className={styles.header}>
            <img
              src="/company-logo-small.webp"
              alt="Cosmotech Logo"
              className={styles.logo}
              onError={(e) => {
                e.target.style.display = "none";
              }}
            />
            <h1 className={styles.companyName}>COSMOTECH</h1>
            <p className={styles.subtitle}>Precision tooling portal</p>
          </div>

          <form onSubmit={handleLogin}>
            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="login-email">
                Authorized Email
              </label>
              <div className={styles.inputWrapper}>
                <Mail size={18} className={styles.icon} />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  placeholder="user@cosmotech.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className={styles.input}
                />
              </div>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label} htmlFor="login-password">
                Security Key
              </label>
              <div className={styles.inputWrapper}>
                <Lock size={18} className={styles.icon} />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className={styles.input}
                />
              </div>
            </div>

            <div>
              <button type="submit" className={styles.button} disabled={loading}>
                {loading ? (
                  <>
                    <Settings size={18} className={styles.spindleSpin} />
                    ...
                  </>
                ) : (
                  <>
                    Login
                    <ArrowRight size={18} className={styles.btnIcon} />
                  </>
                )}
              </button>
            </div>
          </form>

          {error && (
            <div className={styles.error} role="alert">
              <AlertOctagon size={18} />
              <span>{error}</span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
