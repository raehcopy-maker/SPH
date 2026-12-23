
import { useEffect, useState } from "react";
import { platformSupabase } from "../lib/platformSupabase";
import { useAccessGuard } from "../lib/useAccessGuard";

import PlatformAdminLogin from "./PlatformAdminLogin";
import PlatformAdminDashboard from "./PlatformAdminDashboard";
import PlatformPasswordReset from "./PlatformPasswordReset";

const INACTIVITY_LIMIT_MS = 15 * 60 * 1000;

const ACTIVITY_EVENTS = [
  "mousemove",
  "keydown",
  "click",
  "touchstart",
  "scroll",
];

export default function PlatformAdminRoute() {
  const {
    session,
    accessState,
    checking,
    retry,
    logout,
  } = useAccessGuard(
    platformSupabase,
    "is_platform_admin",
  );

  const [passwordRecovery, setPasswordRecovery] = useState(false);

  // Detect a Supabase password-recovery session.
  useEffect(() => {
    const {
      data: { subscription },
    } = platformSupabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setPasswordRecovery(true);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Automatically log out after 15 minutes without activity.
  useEffect(() => {
    if (
      accessState !== "authorized" ||
      passwordRecovery
    ) {
      return;
    }

    let timer = window.setTimeout(() => {
      void logout();
    }, INACTIVITY_LIMIT_MS);

    const resetTimer = () => {
      window.clearTimeout(timer);

      timer = window.setTimeout(() => {
        void logout();
      }, INACTIVITY_LIMIT_MS);
    };

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, resetTimer, {
        passive: true,
      });
    });

    return () => {
      window.clearTimeout(timer);

      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, resetTimer);
      });
    };
  }, [accessState, passwordRecovery, logout]);

  // Password recovery takes priority over normal authentication UI.
  if (passwordRecovery) {
    return (
      <PlatformPasswordReset
        onDone={async () => {
          await logout();
          setPasswordRecovery(false);
        }}
      />
    );
  }

  if (
    accessState === "loading" ||
    (session && checking && accessState !== "authorized")
  ) {
    return (
      <div className="admin-loading">
        Vérification des accès...
      </div>
    );
  }

  if (accessState === "error") {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <h1>Connexion temporairement indisponible</h1>

          <p>
            Impossible de vérifier vos autorisations.
            Veuillez réessayer.
          </p>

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

  if (accessState === "unauthorized" && session) {
    return (
      <main className="admin-login-page">
        <div className="admin-login-card">
          <h1>Accès refusé</h1>

          <p>
            Ce compte n'est pas autorisé à administrer
            la plateforme.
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
