
import { useState, useRef, useEffect } from "react";
import type {
  FormEvent,
  ChangeEvent,
  CSSProperties,
  ReactNode,
} from "react";
import AdminRoute from "./admin/AdminRoute";
import PlatformAdminRoute from "./platform-admin/PlatformAdminRoute";
import SalesPage from "./SalesPage";
import { supabase } from "./lib/supabase";
import "./admin/admin.css";
import "./refuge.css";

// ==========================================
// TYPES & CONSTANTS
// ==========================================

interface School {
  school_id: string;
  school_name: string;
  school_slug: string;
  logo_url: string | null;
  primary_color: string;
}

type Category =
  | "harcelement"
  | "violence"
  | "enseignant"
  | "discrimination"
  | "infrastructure"
  | "academique"
  | "autre";

interface FormData {
  category: Category | "";
  person: string;
  description: string;
  location: string;
  date: string;
  urgent: boolean;
}

const CATEGORIES: { value: Category; label: string; icon: string }[] = [
  { value: "harcelement", label: "Harcèlement entre élèves", icon: "👥" },
  { value: "violence", label: "Violence ou menaces", icon: "⚠️" },
  { value: "enseignant", label: "Difficulté avec un membre du personnel", icon: "👤" },
  { value: "discrimination", label: "Discrimination ou exclusion", icon: "⚖️" },
  { value: "infrastructure", label: "Problème d'infrastructure ou matériel", icon: "🏫" },
  { value: "academique", label: "Surcharge ou problème académique", icon: "📚" },
  { value: "autre", label: "Autre situation préoccupante", icon: "•" },
];

const INITIAL_FORM_DATA: FormData = {
  category: "",
  person: "",
  description: "",
  location: "",
  date: "",
  urgent: false,
};

type WizardStep = 1 | 2 | 3;

const WIZARD_STEPS: { step: WizardStep; label: string }[] = [
  { step: 1, label: "1. Catégorie" },
  { step: 2, label: "2. Les faits" },
  { step: 3, label: "3. Détails & Envoi" },
];

// ==========================================
// MINIMAL HEADER
// ==========================================

function MinimalHeader({
  onTrackReport,
  schoolName,
  logoUrl,
}: {
  onTrackReport: () => void;
  schoolName: string;
  logoUrl: string | null;
}) {
  return (
    <header className="site-header wizard-header">
      <div className="header-inner wizard-header-inner">
        <div className="brand">
          <div className="brand-icon">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={`Logo ${schoolName}`}
                style={{ width: "36px", height: "36px", objectFit: "contain" }}
              />
            ) : (
              "🛡️"
            )}
          </div>
          <strong>{schoolName}</strong>
        </div>

        <button
          className="header-button tracking-nav-button"
          type="button"
          onClick={onTrackReport}
        >
          🔎 Suivre mon signalement
        </button>
      </div>
    </header>
  );
}

// ==========================================
// SUCCESS VIEW
// ==========================================

function SuccessView({
  reportNumber,
  onReset,
}: {
  reportNumber: string;
  onReset: () => void;
}) {
  const [copyLabel, setCopyLabel] = useState("📋 Copier le code");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (copied) return;

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [copied]);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(reportNumber);
      setCopyLabel("✓ Code copié");
      setCopied(true);
    } catch {
      setCopyLabel("Copie impossible : note le code à la main");
    }
  }

  return (
    <main className="success-page">
      <section className="success-card wizard-card">
        <div className="success-icon">✓</div>

        <p className="eyebrow">MESSAGE TRANSMIS</p>

        <h1>Ton code de suivi</h1>

        <div className="report-number">
          <strong>{reportNumber}</strong>
        </div>

        <p className="small-text">
          <strong>Garde ce code précieusement.</strong> Il ne sera plus
          affiché et il te permet de suivre ton signalement, sans que personne
          ne sache qui tu es.
        </p>

        <button className="primary-button" type="button" onClick={copyCode}>
          {copyLabel}
        </button>

        <button className="secondary-button" type="button" onClick={onReset}>
          Nouveau signalement
        </button>
      </section>
    </main>
  );
}

// ==========================================
// REPORT WIZARD
// ==========================================

function ReportWizard({
  onSuccess,
  schoolSlug,
}: {
  onSuccess: (trackingCode: string) => void;
  schoolSlug: string;
}) {
  const [step, setStep] = useState<WizardStep>(1);
  const [formData, setFormData] = useState<FormData>(INITIAL_FORM_DATA);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const descriptionRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (step === 2) {
      requestAnimationFrame(() => descriptionRef.current?.focus());
    }
  }, [step]);

  const hasDraft = formData.description.trim().length > 0;

  useEffect(() => {
    if (!hasDraft) return;

    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasDraft]);

  const handleChange = (field: keyof FormData, value: string | boolean) => {
    setError("");
    setFormData((previous) => ({ ...previous, [field]: value }));
  };

  function goToStep(nextStep: WizardStep) {
    setError("");

    if (nextStep === 2 && !formData.category) {
      setError("Choisis une catégorie.");
      return;
    }

    if (nextStep === 3 && !formData.description.trim()) {
      setError("Décris les faits.");
      return;
    }

    setStep(nextStep);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (step < 3) {
      goToStep((step + 1) as WizardStep);
      return;
    }

    if (loading) return;

    if (!formData.category) {
      setStep(1);
      setError("Choisis une catégorie.");
      return;
    }

    if (!formData.description.trim()) {
      setStep(2);
      setError("Décris les faits.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data, error: supabaseError } = await supabase.rpc(
        "submit_school_report",
        {
          p_school_slug: schoolSlug,
          p_category: formData.category,
          p_person_involved: formData.person.trim() || null,
          p_description: formData.description.trim(),
          p_location: formData.location.trim() || null,
          p_date_occurred: formData.date || null,
          p_urgent: formData.urgent,
        },
      );

      if (supabaseError) {
        console.error("SUPABASE ERROR:", supabaseError);
        setError("Envoi impossible. Réessaie.");
        return;
      }

      const result = (data as { tracking_code: string }[] | null)?.[0];

      if (!result?.tracking_code) {
        setError("Aucun code généré. Réessaie.");
        return;
      }

      onSuccess(result.tracking_code);
    } catch (submissionError) {
      console.error("REPORT SUBMISSION ERROR:", submissionError);
      setError("Erreur technique. Vérifie la connexion.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="report-form wizard-card" onSubmit={handleSubmit} noValidate>
      <div className="wizard-progress-header">
        <span className="wizard-step-counter">Étape {step} sur 3</span>

        <div className="wizard-stepper" aria-label="Étapes du signalement">
          {WIZARD_STEPS.map((item) => {
            const isActive = step === item.step;
            const isDone = step > item.step;

            return (
              <button
                key={item.step}
                type="button"
                aria-current={isActive ? "step" : undefined}
                className={`wizard-step-pill ${isActive ? "active" : ""} ${
                  isDone ? "done" : ""
                }`}
                onClick={() => {
                  if (item.step < step) goToStep(item.step);
                }}
                disabled={item.step > step}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="wizard-progress-track" aria-hidden="true">
          <div
            className="wizard-progress-fill"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>
      </div>

      {step === 1 && (
        <div className="wizard-panel">
          <h1 className="wizard-title">
            De quel type de situation s&apos;agit-il ? *
          </h1>

          <p className="wizard-reassurance">
            🔒 Anonyme : aucun compte, aucun nom demandé. Seules les personnes
            autorisées de l&apos;école peuvent lire ton message.
          </p>

          <div className="wizard-category-grid" role="radiogroup" aria-label="Catégorie">
            {CATEGORIES.map((item) => {
              const selected = formData.category === item.value;

              return (
                <label
                  key={item.value}
                  className={`wizard-category-tile ${selected ? "selected" : ""}`}
                >
                  <input
                    type="radio"
                    name="category"
                    className="visually-hidden"
                    value={item.value}
                    checked={selected}
                    onChange={() => handleChange("category", item.value)}
                  />
                  <span className="wizard-category-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>

          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}

          <div className="wizard-actions wizard-actions-end">
            <button
              type="button"
              className="primary-button"
              disabled={!formData.category}
              onClick={() => goToStep(2)}
            >
              Suivant →
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="wizard-panel">
          <h1 className="wizard-title">Raconte-nous les faits *</h1>

          <div className="form-group">
            <label htmlFor="description" className="visually-hidden">
              Description des faits
            </label>

            <textarea
              ref={descriptionRef}
              id="description"
              required
              rows={7}
              maxLength={1000}
              placeholder="Décris ce qui s'est passé..."
              value={formData.description}
              onChange={(event: ChangeEvent<HTMLTextAreaElement>) =>
                handleChange("description", event.target.value)
              }
            />

            <div className="character-count">
              {formData.description.length}/1000
            </div>
          </div>

          <label className="urgent-option">
            <input
              type="checkbox"
              checked={formData.urgent}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                handleChange("urgent", event.target.checked)
              }
            />
            <span>
              <strong>Situation d&apos;urgence critique</strong>
              <small>
                Danger immédiat : préviens aussi un adulte de confiance tout
                de suite.
              </small>
            </span>
          </label>

          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}

          <div className="wizard-actions">
            <button
              type="button"
              className="secondary-button"
              onClick={() => goToStep(1)}
            >
              ← Retour
            </button>

            <button
              type="button"
              className="primary-button"
              disabled={!formData.description.trim()}
              onClick={() => goToStep(3)}
            >
              Suivant →
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="wizard-panel">
          <h1 className="wizard-title">Précisions (facultatif)</h1>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="location">Lieu</label>
              <input
                id="location"
                type="text"
                maxLength={150}
                placeholder="Cour, couloir, classe..."
                value={formData.location}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                  handleChange("location", event.target.value)
                }
              />
            </div>

            <div className="form-group">
              <label htmlFor="date">Date approximative</label>
              <input
                id="date"
                type="date"
                value={formData.date}
                onChange={(event: ChangeEvent<HTMLInputElement>) =>
                  handleChange("date", event.target.value)
                }
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="person">Personne(s) concernée(s)</label>
            <input
              id="person"
              type="text"
              maxLength={120}
              placeholder="Nom ou rôle (facultatif)"
              value={formData.person}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                handleChange("person", event.target.value)
              }
            />
          </div>

          {error && (
            <div className="error-message" role="alert">
              {error}
            </div>
          )}

          <div className="wizard-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={loading}
              onClick={() => goToStep(2)}
            >
              ← Retour
            </button>

            <button type="submit" className="submit-button" disabled={loading}>
              {loading ? "Envoi..." : "🛡️ Transmettre le signalement"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

// ==========================================
// REPORT TRACKING
// ==========================================

type TrackedReport = {
  tracking_code: string;
  status: string;
};

const STATUS_INFO: Record<
  string,
  { label: string; description: string; step: number }
> = {
  New: {
    label: "Nouveau",
    description: "Ton signalement a été reçu et attend son examen.",
    step: 1,
  },
  Reviewing: {
    label: "En cours d'examen",
    description: "L'administration examine actuellement ton signalement.",
    step: 2,
  },
  Investigating: {
    label: "En cours d'examen",
    description: "L'administration examine actuellement ton signalement.",
    step: 2,
  },
  Resolved: {
    label: "Traité",
    description: "L'administration a marqué ce signalement comme traité.",
    step: 3,
  },
};

const TRACKING_STEPS = [
  { label: "Reçu", step: 1 },
  { label: "En cours", step: 2 },
  { label: "Traité", step: 3 },
];

function TrackingView({
  onBack,
  schoolSlug,
}: {
  onBack: () => void;
  schoolSlug: string;
}) {
  const [code, setCode] = useState("");
  const [report, setReport] = useState<TrackedReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    setReport(null);
    setError("");

    const normalizedCode = code.trim().toUpperCase();

    if (!normalizedCode) {
      setError("Entre ton code.");
      return;
    }

    setLoading(true);

    try {
      const { data, error: lookupError } = await supabase.rpc(
        "get_report_progress",
        {
          p_school_slug: schoolSlug,
          p_tracking_code: normalizedCode,
        },
      );

      if (lookupError) {
        console.error("Tracking lookup error:", lookupError);
        setError("Suivi indisponible. Réessaie plus tard.");
        return;
      }

      const result = (data as TrackedReport[] | null)?.[0];

      if (!result) {
        setError("Code introuvable. Vérifie les caractères et réessaie.");
        return;
      }

      setReport(result);
    } catch (lookupError) {
      console.error("Tracking error:", lookupError);
      setError("Erreur technique. Réessaie plus tard.");
    } finally {
      setLoading(false);
    }
  }

  const currentStatus = report
    ? STATUS_INFO[report.status] ?? {
        label: "Statut indisponible",
        description: "Le statut actuel ne peut pas être affiché.",
        step: 0,
      }
    : null;

  return (
    <main className="success-page tracking-page">
      <section className="success-card tracking-card wizard-card">
        <button type="button" className="tracking-back-button" onClick={onBack}>
          ← Retour
        </button>

        <h1>Suivi du signalement</h1>

        <form onSubmit={handleSearch} className="tracking-form">
          <label htmlFor="tracking-code">Code de suivi</label>

          <input
            id="tracking-code"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder="SCH-A1B2C3D4"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            maxLength={40}
            required
          />

          <button type="submit" className="primary-button" disabled={loading}>
            {loading ? "Recherche..." : "Consulter"}
          </button>
        </form>

        {error && (
          <div className="error-message" role="alert">
            {error}
          </div>
        )}

        {report && currentStatus && (
          <div className="tracking-result" aria-live="polite">
            <div className="report-number">
              <strong>{report.tracking_code}</strong>
            </div>

            <h2>{currentStatus.label}</h2>
            <p className="tracking-status-text">{currentStatus.description}</p>

            <div className="tracking-steps">
              {TRACKING_STEPS.map((item) => (
                <div
                  key={item.step}
                  className={`tracking-step ${
                    currentStatus.step >= item.step ? "completed" : ""
                  }`}
                >
                  <span>{currentStatus.step >= item.step ? "✓" : item.step}</span>
                  <small>{item.label}</small>
                </div>
              ))}
            </div>

            <p className="small-text">
              Pour protéger ta confidentialité, seuls le code et le statut sont
              affichés.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

// ==========================================
// MAIN APP COMPONENT
// ==========================================

export default function App() {
  const [school, setSchool] = useState<School | null>(null);
  const [schoolLoading, setSchoolLoading] = useState(true);
  const [schoolError, setSchoolError] = useState("");
  const [schoolRetryable, setSchoolRetryable] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [reportNumber, setReportNumber] = useState<string | null>(null);
  const [hash, setHash] = useState(window.location.hash);

  const pathname = window.location.pathname.replace(/^\/+|\/+$/g, "");
  const pathParts = pathname.split("/").filter(Boolean);

  const isPlatformAdmin =
    pathParts.length === 1 && pathParts[0] === "platform-admin";

  // Public sales homepage: /
  const isHomePage = pathParts.length === 0;

  const isAdminPage = pathParts.length === 2 && pathParts[1] === "admin";

  const schoolSlug = pathParts[0] ?? "";
  const showTracking = hash === "#suivi";

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadSchool() {
      setSchool(null);
      setSchoolError("");
      setSchoolRetryable(false);
      setSchoolLoading(true);

      // These routes do not need a school lookup.
      if (isPlatformAdmin || isHomePage) {
        setSchoolLoading(false);
        return;
      }

      if (
        !schoolSlug ||
        (pathParts.length !== 1 && pathParts.length !== 2) ||
        (pathParts.length === 2 && pathParts[1] !== "admin")
      ) {
        setSchoolError("Adresse invalide.");
        setSchoolLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase.rpc("get_public_school", {
          p_slug: schoolSlug,
        });

        if (cancelled) return;

        if (error) {
          console.error("School lookup error:", error);
          setSchoolError("Chargement impossible.");
          setSchoolRetryable(true);
          setSchoolLoading(false);
          return;
        }

        const result = (data as School[] | null)?.[0];

        if (!result) {
          setSchoolError(
            "Cet établissement n'existe pas ou son espace est indisponible.",
          );
          setSchoolLoading(false);
          return;
        }

        setSchool(result);
        setSchoolLoading(false);
      } catch (error) {
        if (cancelled) return;

        console.error("School loading error:", error);
        setSchoolError("Erreur technique. Vérifie ta connexion.");
        setSchoolRetryable(true);
        setSchoolLoading(false);
      }
    }

    loadSchool();

    return () => {
      cancelled = true;
    };
  }, [schoolSlug, isPlatformAdmin, isHomePage, pathname, retryKey]);

  // Platform administration.
  if (isPlatformAdmin) {
    return <PlatformAdminRoute />;
  }

  // Public marketing homepage.
  if (isHomePage) {
    return <SalesPage />;
  }

  if (schoolLoading) {
    return <div className="admin-loading">Chargement...</div>;
  }

  if (schoolError || !school) {
    return (
      <main className="success-page">
        <section className="success-card wizard-card">
          <h1>{schoolError || "Établissement introuvable."}</h1>

          {schoolRetryable && (
            <button
              type="button"
              className="primary-button"
              onClick={() => setRetryKey((key) => key + 1)}
            >
              Réessayer
            </button>
          )}
        </section>
      </main>
    );
  }

  // School administration.
  if (isAdminPage) {
    return (
      <AdminRoute
        schoolId={school.school_id}
        schoolName={school.school_name}
        logoUrl={school.logo_url}
        primaryColor={school.primary_color}
      />
    );
  }

  const branded = (children: ReactNode) => (
    <div
      className="portal-shell"
      style={{ "--school-primary": school.primary_color } as CSSProperties}
    >
      {children}
    </div>
  );

  // Student report tracking.
  if (showTracking) {
    return branded(
      <TrackingView
        schoolSlug={school.school_slug}
        onBack={() => {
          window.location.hash = "";
        }}
      />,
    );
  }

  // Successful report submission.
  if (reportNumber) {
    return branded(
      <SuccessView
        reportNumber={reportNumber}
        onReset={() => setReportNumber(null)}
      />,
    );
  }

  // Student reporting portal.
  return branded(
    <main className="wizard-page">
      <MinimalHeader
        schoolName={school.school_name}
        logoUrl={school.logo_url}
        onTrackReport={() => {
          window.location.hash = "#suivi";
          window.scrollTo({ top: 0 });
        }}
      />

      <section className="wizard-stage">
        <ReportWizard
          schoolSlug={school.school_slug}
          onSuccess={(trackingCode) => {
            setReportNumber(trackingCode);
            window.location.hash = "";
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      </section>
    </main>,
  );
}

