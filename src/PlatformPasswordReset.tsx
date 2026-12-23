import { useState } from "react";
import type { FormEvent } from "react";
import { platformSupabase } from "../lib/platformSupabase";
import "./platform-admin.css";

const MIN_LENGTH = 12;

interface PlatformPasswordResetProps {
  // Appelé après le changement réussi : la route déconnecte l'utilisateur
  // pour l'obliger à se reconnecter avec son nouveau mot de passe.
  onDone: () => void | Promise<void>;
}

export default function PlatformPasswordReset({
  onDone,
}: PlatformPasswordResetProps) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setError("");

    if (password.length < MIN_LENGTH) {
      setError(
        `Le mot de passe doit contenir au moins ${MIN_LENGTH} caractères.`,
      );
      return;
    }

    if (password !== confirmation) {
      setError("Les deux mots de passe ne correspondent pas.");
      return;
    }

    setLoading(true);

    try {
      const { error: updateError } = await platformSupabase.auth.updateUser({
        password,
      });

      if (updateError) {
        console.error("Platform password update error:", updateError);
        setError(
          "Impossible de modifier le mot de passe. Le lien a peut-être expiré : redemandez une réinitialisation.",
        );
        setLoading(false);
        return;
      }

      await onDone();
    } catch (updateError) {
      console.error("Platform password update failed:", updateError);
      setError("Une erreur technique est survenue. Veuillez réessayer.");
      setLoading(false);
    }
  }

  return (
    <main className="platform-login-page">
      <section className="platform-login-card">
        <div className="platform-login-heading">
          <p className="platform-eyebrow">SÉCURITÉ</p>

          <h1>Nouveau mot de passe</h1>

          <p>
            Choisissez un mot de passe d'au moins {MIN_LENGTH} caractères.
            Vous serez ensuite invité à vous reconnecter.
          </p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="platform-form-group">
            <label htmlFor="new-password">Nouveau mot de passe</label>

            <div className="platform-password-wrapper">
              <input
                id="new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={MIN_LENGTH}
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

          <div className="platform-form-group">
            <label htmlFor="confirm-password">Confirmation</label>

            <input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              required
              disabled={loading}
            />
          </div>

          {error && (
            <div className="platform-error" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="platform-login-button"
            disabled={loading}
          >
            {loading ? "Enregistrement..." : "Enregistrer le mot de passe"}
          </button>
        </form>
      </section>
    </main>
  );
}
