import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { platformSupabase } from "../lib/platformSupabase";
import "./platform-admin.css";

const GENERIC_LOGIN_ERROR =
  "Identifiants incorrects ou connexion impossible. Vérifiez vos informations et réessayez.";

const RESET_NOTICE =
  "Si cette adresse correspond à un compte, un lien de réinitialisation sera envoyé.";

export default function PlatformAdminLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetMessage, setResetMessage] = useState("");

  // Cette page ne doit pas être indexée par les moteurs de recherche.
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);

    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");
    setResetMessage("");
    setLoading(true);

    try {
      const { error: loginError } =
        await platformSupabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password,
        });

      if (loginError) {
        console.error("Platform login error:", loginError);
        setError(GENERIC_LOGIN_ERROR);
        setLoading(false);
      }

      // Succès : PlatformAdminRoute prend le relais (vérification
      // is_platform_admin) et remplace cet écran. On garde donc
      // le formulaire verrouillé pour éviter un clignotement.
    } catch (loginError) {
      console.error("Platform login failed:", loginError);
      setError(GENERIC_LOGIN_ERROR);
      setLoading(false);
    }
  }

  async function handlePasswordReset() {
    if (loading) return;

    const normalizedEmail = email.trim().toLowerCase();

    setError("");
    setResetMessage("");

    if (!normalizedEmail) {
      setError(
        "Entrez votre adresse email avant de demander une réinitialisation.",
      );
      return;
    }

    setLoading(true);

    try {
      const { error: resetError } =
        await platformSupabase.auth.resetPasswordForEmail(normalizedEmail, {
          // Cette URL doit figurer dans les "Redirect URLs" autorisées
          // de Supabase (Authentication → URL Configuration).
          redirectTo: `${window.location.origin}/platform-admin`,
        });

      if (resetError) {
        console.error("Platform password reset error:", resetError);
      }
    } catch (resetError) {
      console.error("Platform password reset failed:", resetError);
    } finally {
      // Message identique que le compte existe ou non.
      setResetMessage(RESET_NOTICE);
      setLoading(false);
    }
  }

  return (
    <main className="platform-login-page">
      <section className="platform-login-card">
        <div className="platform-login-brand">
          <div className="platform-login-logo">🛡️</div>

          <span>SCHOOL PROBLEM HUB</span>
          <small>PLATFORM MANAGEMENT</small>
        </div>

        <div className="platform-login-heading">
          <p className="platform-eyebrow">ESPACE PRIVÉ</p>

          <h1>Administration</h1>

          <p>
            Connectez-vous pour gérer les établissements de la plateforme.
          </p>
        </div>

        <form onSubmit={handleLogin}>
          <div className="platform-form-group">
            <label htmlFor="platform-email">Adresse email</label>

            <input
              id="platform-email"
              type="email"
              autoComplete="username"
              placeholder="admin@exemple.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="platform-form-group">
            <label htmlFor="platform-password">Mot de passe</label>

            <div className="platform-password-wrapper">
              <input
                id="platform-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Votre mot de passe"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={loading}
              />

              <button
                type="button"
                className="platform-password-toggle"
                onClick={() => setShowPassword((value) => !value)}
                disabled={loading}
                aria-pressed={showPassword}
                aria-label={
                  showPassword
                    ? "Masquer le mot de passe"
                    : "Afficher le mot de passe"
                }
              >
                {showPassword ? "Masquer" : "Afficher"}
              </button>
            </div>
          </div>

          {error && (
            <div className="platform-error" role="alert">
              {error}
            </div>
          )}

          {resetMessage && (
            <div className="platform-success" role="status">
              {resetMessage}
            </div>
          )}

          <button
            type="submit"
            className="platform-login-button"
            disabled={loading}
          >
            {loading ? "Connexion..." : "Se connecter"}
          </button>
        </form>

        <button
          type="button"
          className="platform-forgot-password"
          onClick={handlePasswordReset}
          disabled={loading}
        >
          Mot de passe oublié ?
        </button>

        <div className="platform-login-footer">
          <span>🔒 Accès réservé aux administrateurs autorisés.</span>
          <span>School Problem Hub © 2026</span>
        </div>
      </section>
    </main>
  );
}
