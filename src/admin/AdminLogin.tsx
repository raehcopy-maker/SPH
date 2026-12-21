import { useState } from "react";
import type { FormEvent, CSSProperties } from "react";
import { supabase } from "../lib/supabase";

interface AdminLoginProps {
  schoolId: string;
  schoolName: string;
  logoUrl?: string | null;
  primaryColor?: string;
  onLogin: () => void;
}

// Même message pour tous les échecs : on ne révèle jamais
// si le mot de passe était correct ou si le compte existe.
const GENERIC_LOGIN_ERROR =
  "Connexion impossible. Vérifiez vos identifiants ou vos autorisations.";

// Ne doit jamais bloquer l'affichage d'une erreur si le réseau tombe.
async function safeLocalSignOut() {
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch (signOutError) {
    console.error("Sign out error:", signOutError);
  }
}

export default function AdminLogin({
  schoolId,
  schoolName,
  logoUrl = null,
  primaryColor,
  onLogin,
}: AdminLoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setLoading(true);
    setError("");
    setInfo("");

    try {
      // 1. Authentification
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (loginError) {
        console.error("Supabase login error:", loginError);
        setError(GENERIC_LOGIN_ERROR);
        return;
      }

      // 2. Vérification d'appartenance à CETTE école
      const { data: isAuthorized, error: authorizationError } =
        await supabase.rpc("is_school_admin", {
          p_school_id: schoolId,
        });

      if (authorizationError || isAuthorized !== true) {
        if (authorizationError) {
          console.error("School authorization error:", authorizationError);
        }

        // "local" : ne déconnecte pas l'admin d'une autre école
        // sur ses autres appareils.
        await safeLocalSignOut();
        setError(GENERIC_LOGIN_ERROR);
        return;
      }

      // 3. Succès
      onLogin();
    } catch (loginError) {
      console.error("Admin login error:", loginError);
      await safeLocalSignOut();
      setError("Une erreur technique est survenue. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    if (loading) return;

    setError("");
    setInfo("");

    const normalizedEmail = email.trim().toLowerCase();

    if (!normalizedEmail) {
      setError("Entrez votre adresse email ci-dessus, puis réessayez.");
      return;
    }

    setLoading(true);

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        normalizedEmail,
        { redirectTo: window.location.href },
      );

      if (resetError) {
        console.error("Password reset error:", resetError);
      }

      // Message identique que le compte existe ou non
      setInfo(
        "Si un compte existe pour cette adresse, un email de réinitialisation vient d'être envoyé.",
      );
    } catch (resetError) {
      console.error("Password reset error:", resetError);
      setError("Une erreur technique est survenue. Veuillez réessayer.");
    } finally {
      setLoading(false);
    }
  }

  const brandingStyle = primaryColor
    ? ({ "--school-primary": primaryColor } as CSSProperties)
    : undefined;

  return (
    <main className="admin-login-page" style={brandingStyle}>
      <div className="admin-login-card">
        <div className="admin-logo">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={`Logo ${schoolName}`}
              style={{ width: "100%", height: "100%", objectFit: "contain" }}
            />
          ) : (
            "🛡️"
          )}
        </div>

        <p className="admin-eyebrow">ESPACE ADMINISTRATION</p>

        <h1>Bienvenue</h1>

        <p className="admin-login-description">
          Connectez-vous pour consulter et traiter les signalements de{" "}
          {schoolName}.
        </p>

        <form onSubmit={handleSubmit}>
          <div className="admin-form-group">
            <label htmlFor="admin-email">Adresse email</label>

            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              placeholder="admin@ecole.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              disabled={loading}
            />
          </div>

          <div className="admin-form-group">
            <label htmlFor="admin-password">Mot de passe</label>

            <div className="admin-password-wrap">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={loading}
              />

              <button
                type="button"
                className="admin-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={
                  showPassword
                    ? "Masquer le mot de passe"
                    : "Afficher le mot de passe"
                }
                aria-pressed={showPassword}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          {error && (
            <div className="admin-error" role="alert">
              {error}
            </div>
          )}

          {info && (
            <div className="admin-info" role="status">
              {info}
            </div>
          )}

          <button
            type="submit"
            className="admin-login-button"
            disabled={loading}
          >
            {loading ? "Connexion..." : "Se connecter"}
          </button>

          <button
            type="button"
            className="admin-link-button"
            onClick={handleForgotPassword}
            disabled={loading}
          >
            Mot de passe oublié ?
          </button>
        </form>

        <p className="admin-security-note">
          🔒 Accès réservé aux administrateurs autorisés.
        </p>
      </div>
    </main>
  );
}
