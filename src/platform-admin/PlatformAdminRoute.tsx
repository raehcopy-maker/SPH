import { useEffect } from "react";
import { platformSupabase } from "../lib/platformSupabase";
import { useAccessGuard } from "../lib/useAccessGuard";
import PlatformAdminLogin from "./PlatformAdminLogin";
import PlatformAdminDashboard from "./PlatformAdminDashboard";

const INACTIVITY_LIMIT_MS = 15 * 60 * 1000;
const ACTIVITY_EVENTS = ["mousemove", "keydown", "click", "touchstart", "scroll"];

export default function PlatformAdminRoute() {
  const { session, accessState, checking, retry, logout } = useAccessGuard(
    platformSupabase,
    "is_platform_admin",
  );

  // Déconnexion automatique après 15 minutes d'inactivité.
  useEffect(() => {
    if (accessState !== "authorized") return;

    let timer = window.setTimeout(() => void logout(), INACTIVITY_LIMIT_MS);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void logout(), INACTIVITY_LIMIT_MS);
    };

    ACTIVITY_EVENTS.forEach((name) =>
      window.addEventListener(name, resetTimer, { passive: true }),
    );

    return () => {
      window.clearTimeout(timer);
      ACTIVITY_EVENTS.forEach((name) =>
        window.removeEventListener(name, resetTimer),
      );
    };
  }, [accessState, logout]);

  // Vérification en cours (y compris juste après une connexion) :
  // on évite d'afficher "accès refusé" par erreur.
  if (
    accessState === "loading" ||
    (session && checking && accessState !== "authorized")
  ) {
    return <div className="admin-loading">Vérification des accès...</div>;
  }

  if (accessState === "error") {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <h1>Connexion temporairement indisponible</h1>

          <p>Impossible de vérifier vos autorisations. Veuillez réessayer.</p>

          <button
            type="button"
            className="admin-login-button"
            onClick={retry}
          >
            Réessayer
          </button>

          {session && (
            <button
              type="button"
              className="admin-link-button"
              onClick={() => void logout()}
            >
              Se déconnecter
            </button>
          )}
        </div>
      </main>
    );
  }

  // Connecté mais sans droits : message clair + déconnexion.
  if (accessState === "unauthorized" && session) {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <h1>Accès refusé</h1>

          <p>
            Ce compte n'est pas autorisé à administrer la plateforme.
          </p>

          <button
            type="button"
            className="admin-login-button"
            onClick={() => void logout()}
          >
            Se déconnecter
          </button>
        </div>
      </main>
    );
  }

  if (accessState === "unauthorized" || !session) {
    return <PlatformAdminLogin />;
  }

  return <PlatformAdminDashboard onLogout={logout} />;
}
