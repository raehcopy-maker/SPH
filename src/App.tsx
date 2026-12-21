import { useState, useRef, useEffect } from "react";
import type {
  FormEvent,
  ChangeEvent,
  CSSProperties,
  ReactNode,
} from "react";
import AdminRoute from "./admin/AdminRoute";
import { supabase } from "./lib/supabase";
import "./admin/admin.css";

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

const CATEGORIES: { value: Category; label: string }[] = [
  { value: "harcelement", label: "Harcèlement entre élèves" },
  { value: "violence", label: "Violence ou menaces" },
  { value: "enseignant", label: "Difficulté avec un membre du personnel" },
  { value: "discrimination", label: "Discrimination ou exclusion" },
  { value: "infrastructure", label: "Problème d'infrastructure ou matériel" },
  { value: "academique", label: "Surcharge ou problème académique" },
  { value: "autre", label: "Autre situation préoccupante" },
];

const INITIAL_FORM_DATA: FormData = {
  category: "",
  person: "",
  description: "",
  location: "",
  date: "",
  urgent: false,
};

// ==========================================
// HEADER
// ==========================================

function Header({
  onScrollToReport,
  onTrackReport,
  schoolName,
  logoUrl,
}: {
  onScrollToReport: () => void;
  onTrackReport: () => void;
  schoolName: string;
  logoUrl: string | null;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="site-header">
      <div className="header-inner">
        <button
          className="brand"
          type="button"
          onClick={() => {
            closeMenu();
            window.location.hash = "#accueil";
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          aria-label="Retour à l'accueil"
        >
          <div className="brand-icon">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={`Logo ${schoolName}`}
                style={{
                  width: "42px",
                  height: "42px",
                  objectFit: "contain",
                }}
              />
            ) : (
              "🛡️"
            )}
          </div>

          <div>
            <strong>{schoolName}</strong>
            <span>Écoute · Protection · Action</span>
          </div>
        </button>

        <button
          className="mobile-menu-toggle"
          type="button"
          aria-label={menuOpen ? "Fermer le menu" : "Ouvrir le menu"}
          aria-expanded={menuOpen}
          aria-controls="site-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? "✕" : "☰"}
        </button>

        <nav
          id="site-navigation"
          className={`desktop-nav ${menuOpen ? "mobile-nav-open" : ""}`}
        >
          <a href="#accueil" onClick={closeMenu}>
            Accueil
          </a>

          <a href="#confiance" onClick={closeMenu}>
            Notre engagement
          </a>

          <button
            className="header-button tracking-nav-button"
            type="button"
            onClick={() => {
              closeMenu();
              onTrackReport();
            }}
          >
            🔎 Suivre mon signalement
          </button>

          <button
            className="header-button"
            type="button"
            onClick={() => {
              closeMenu();
              onScrollToReport();
            }}
          >
            Faire un signalement
          </button>
        </nav>
      </div>
    </header>
  );
}

// ==========================================
// INTRO
// ==========================================

function Intro() {
  return (
    <section
      id="accueil"
      style={{
        padding: "24px 20px 0",
        textAlign: "center",
      }}
    >
      <h1
        style={{
          margin: "0 0 8px",
          fontSize: "clamp(1.6rem, 6vw, 2.5rem)",
        }}
      >
        Tu as le droit d'être en sécurité.
      </h1>

      <p style={{ margin: 0 }}>
        Signale un problème à l'école, sans créer de compte.
      </p>
    </section>
  );
}

// ==========================================
// TRUST SECTION
// ==========================================

const TRUST_CARDS = [
  {
    image: "/images/trust-anonymous.JPG",
    alt: "Sécurité et confidentialité",
    icon: "🔐",
    title: "Pas de compte à créer.",
    text: "Tu n'as pas besoin de fournir ton nom pour envoyer un signalement. Un code unique te permet d'en suivre l'évolution.",
  },
  {
    image: "/images/trust-discussion.JPG",
    alt: "Écoute attentive",
    icon: "🛡️",
    title: "Une démarche de protection.",
    text: "Les signalements sont réservés aux personnes autorisées à les examiner dans l'établissement.",
  },
  {
    image: "/images/trust-investigation.JPG",
    alt: "Examen rigoureux",
    icon: "🎯",
    title: "Un examen attentif.",
    text: "Chaque signalement transmis peut être examiné par l'équipe référente afin de déterminer les mesures appropriées.",
  },
];

function TrustSection() {
  return (
    <section id="confiance" className="trust-section">
      <div className="section-heading">
        <p className="eyebrow">TRANSPARENCE</p>

        <h2>
          Que se passe-t-il après
          <br />
          avoir envoyé ton message ?
        </h2>

        <p>
          Voici comment l'administration peut examiner et traiter les
          situations signalées.
        </p>
      </div>

      <div className="trust-grid">
        {TRUST_CARDS.map((card) => (
          <article className="trust-card" key={card.title}>
            <img src={card.image} alt={card.alt} loading="lazy" />

            <div className="trust-card-content">
              <div className="trust-icon">{card.icon}</div>
              <h3>{card.title}</h3>
              <p>{card.text}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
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

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(reportNumber);
      setCopyLabel("✓ Code copié");
    } catch {
      setCopyLabel("Copie impossible : note le code à la main");
    }
  }

  return (
    <main className="success-page">
      <section className="success-card">
        <div className="success-icon">✓</div>

        <p className="eyebrow">MESSAGE TRANSMIS AVEC SUCCÈS</p>

        <h1>Merci d'avoir pris la parole.</h1>

        <p className="success-description">
          Ton message a bien été transmis à l'équipe de l'établissement pour
          examen.
        </p>

        <div className="report-number">
          <span>Ton code secret de suivi</span>
          <strong>{reportNumber}</strong>
        </div>

        <button
          className="primary-button"
          type="button"
          onClick={copyCode}
        >
          {copyLabel}
        </button>

        <p className="small-text">
          Note bien ce code quelque part en lieu sûr. Il te permettra de
          connaître l'avancement du traitement de ton signalement.
        </p>

        <button
          className="primary-button"
          type="button"
          onClick={onReset}
        >
          Effectuer un autre signalement
        </button>
      </section>
    </main>
  );
}

// ==========================================
// REPORT FORM
// ==========================================

function ReportForm({
  onSuccess,
  schoolSlug,
}: {
  onSuccess: (trackingCode: string) => void;
  schoolSlug: string;
}) {
  const [formData, setFormData] = useState<FormData>(INITIAL_FORM_DATA);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (field: keyof FormData, value: string | boolean) => {
    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (loading) return;

    if (!formData.category) {
      setError("Choisis le type de situation.");
      return;
    }

    if (!formData.description.trim()) {
      setError("Veuillez décrire le problème rencontré.");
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
        setError("Impossible d'envoyer le message. Veuillez réessayer.");
        return;
      }

      const result = (data as { tracking_code: string }[] | null)?.[0];

      if (!result?.tracking_code) {
        setError(
          "Aucun code de suivi n'a été généré. Veuillez réessayer.",
        );
        return;
      }

      onSuccess(result.tracking_code);
    } catch (submissionError) {
      console.error("REPORT SUBMISSION ERROR:", submissionError);
      setError(
        "Une erreur technique est survenue. Vérifie ta connexion.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="report-form" onSubmit={handleSubmit}>
      <div className="form-header">
        <span>✍️</span>

        <div>
          <h3>Décris ce qui se passe</h3>
          <p>Exprime-toi librement. Les champs avec * sont requis.</p>
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="category">
          De quel type de situation s'agit-il ? *
        </label>

        <select
          id="category"
          required
          value={formData.category}
          onChange={(event) =>
            handleChange("category", event.target.value)
          }
        >
          <option value="" disabled>
            Choisis une situation…
          </option>

          {CATEGORIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      <div className="form-group">
        <label htmlFor="person">
          Personne(s) concernée(s) <span>Facultatif</span>
        </label>

        <input
          id="person"
          type="text"
          maxLength={120}
          placeholder="Nom ou rôle (ex: élève de 4ème, professeur...)"
          value={formData.person}
          onChange={(event: ChangeEvent<HTMLInputElement>) =>
            handleChange("person", event.target.value)
          }
        />
      </div>

      <div className="form-group">
        <label htmlFor="description">
          Raconte-nous les faits en détail *
        </label>

        <textarea
          id="description"
          required
          rows={6}
          maxLength={1000}
          placeholder="Que s'est-il passé ? Quand est-ce que cela a commencé ? Sois aussi précis que possible..."
          value={formData.description}
          onChange={(event: ChangeEvent<HTMLTextAreaElement>) =>
            handleChange("description", event.target.value)
          }
        />

        <div className="character-count">
          {formData.description.length}/1000 caractères
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="location">
            Où cela s'est-il produit ?
          </label>

          <input
            id="location"
            type="text"
            maxLength={150}
            placeholder="Ex: Cour de récréation, couloir, cantine..."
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

      <label className="urgent-option">
        <input
          type="checkbox"
          checked={formData.urgent}
          onChange={(event: ChangeEvent<HTMLInputElement>) =>
            handleChange("urgent", event.target.checked)
          }
        />

        <span>
          <strong>Situation d'urgence critique</strong>

          <small>
            Coche cette case si quelqu'un est en danger immédiat ou s'il
            existe un risque de violence imminente. En cas de danger immédiat,
            ne te limite pas à ce formulaire : préviens immédiatement un
            adulte de confiance ou les services d'urgence disponibles.
          </small>
        </span>
      </label>

      {error && (
        <div className="error-message" role="alert">
          {error}
        </div>
      )}

      <button
        type="submit"
        className="submit-button"
        disabled={loading}
      >
        {loading
          ? "Transmission sécurisée..."
          : "🛡️ Transmettre mon signalement"}
      </button>

      <p className="form-footer">
        🔒 Ton signalement est destiné aux personnes autorisées de ton
        établissement. Tu n'es pas seul(e).
      </p>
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
    description: "L'administration a commencé à examiner ton signalement.",
    step: 2,
  },
  Resolved: {
    label: "Traité",
    description:
      "Le signalement a été marqué comme traité par l'administration.",
    step: 3,
  },
};

const TRACKING_STEPS = [
  { label: "Reçu", step: 1 },
  { label: "En cours d'examen", step: 2 },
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
      setError("Entre ton code de suivi.");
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
        setError(
          "Le suivi est momentanément indisponible. Réessaie plus tard.",
        );
        return;
      }

      const result = (data as TrackedReport[] | null)?.[0];

      if (!result) {
        setError(
          "Aucun signalement trouvé avec ce code. Vérifie les caractères et réessaie.",
        );
        return;
      }

      setReport(result);
    } catch (lookupError) {
      console.error("Tracking error:", lookupError);
      setError("Une erreur technique est survenue. Réessaie plus tard.");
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
      <section className="success-card tracking-card">
        <button
          type="button"
          className="tracking-back-button"
          onClick={onBack}
        >
          ← Retour à l'accueil
        </button>

        <div className="success-icon">🔎</div>

        <p className="eyebrow">SUIVI CONFIDENTIEL</p>

        <h1>Où en est ton signalement ?</h1>

        <p className="success-description">
          Entre le code reçu après l'envoi de ton message pour consulter son
          statut actuel.
        </p>

        <form onSubmit={handleSearch} className="tracking-form">
          <label htmlFor="tracking-code">
            Ton code de suivi
          </label>

          <input
            id="tracking-code"
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder="Ex. SCH-A1B2C3D4"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            maxLength={40}
            required
          />

          <button
            type="submit"
            className="primary-button"
            disabled={loading}
          >
            {loading ? "Recherche..." : "Consulter le suivi"}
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
              <span>Code du signalement</span>
              <strong>{report.tracking_code}</strong>
            </div>

            <h2>{currentStatus.label}</h2>
            <p>{currentStatus.description}</p>

            <div className="tracking-steps">
              {TRACKING_STEPS.map((item) => (
                <div
                  key={item.step}
                  className={`tracking-step ${
                    currentStatus.step >= item.step ? "completed" : ""
                  }`}
                >
                  <span>
                    {currentStatus.step >= item.step ? "✓" : item.step}
                  </span>

                  <small>{item.label}</small>
                </div>
              ))}
            </div>

            <p className="small-text">
              Pour protéger ta confidentialité, seuls le code et le statut
              du signalement sont affichés.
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
  const [reportNumber, setReportNumber] = useState<string | null>(null);
  const [hash, setHash] = useState(window.location.hash);

  const reportSectionRef = useRef<HTMLDivElement>(null);

  const pathname = window.location.pathname.replace(/^\/+|\/+$/g, "");
  const pathParts = pathname.split("/").filter(Boolean);

  const isPlatformAdmin =
    pathParts.length === 1 && pathParts[0] === "platform-admin";

  const isAdminPage =
    pathParts.length === 2 && pathParts[1] === "admin";

  const schoolSlug = pathParts[0] ?? "";
  const showTracking = hash === "#suivi";

  // ==========================================
  // HASH NAVIGATION
  // ==========================================

  useEffect(() => {
    const onHashChange = () => {
      setHash(window.location.hash);
    };

    window.addEventListener("hashchange", onHashChange);

    return () => {
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  // ==========================================
  // LOAD SCHOOL
  // ==========================================

  useEffect(() => {
    let cancelled = false;

    async function loadSchool() {
      setSchool(null);
      setSchoolError("");
      setSchoolLoading(true);

      if (isPlatformAdmin) {
        setSchoolLoading(false);
        return;
      }

      if (
        !schoolSlug ||
        (pathParts.length !== 1 && pathParts.length !== 2) ||
        (pathParts.length === 2 && pathParts[1] !== "admin")
      ) {
        setSchoolError("Adresse de l'établissement invalide.");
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
          setSchoolError(
            "Impossible de charger les informations de l'établissement.",
          );
          setSchoolLoading(false);
          return;
        }

        const result = (data as School[] | null)?.[0];

        if (!result) {
          setSchoolError(
            "Cet établissement n'existe pas ou son espace est actuellement indisponible.",
          );
          setSchoolLoading(false);
          return;
        }

        setSchool(result);
        setSchoolLoading(false);
      } catch (error) {
        if (cancelled) return;

        console.error("School loading error:", error);

        setSchoolError(
          "Une erreur technique est survenue pendant le chargement.",
        );

        setSchoolLoading(false);
      }
    }

    loadSchool();

    return () => {
      cancelled = true;
    };
  }, [schoolSlug, isPlatformAdmin, pathname]);

  // ==========================================
  // NAVIGATION HELPERS
  // ==========================================

  const scrollToReport = () => {
    reportSectionRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  };

  // ==========================================
  // PLATFORM ADMIN
  // ==========================================

  if (isPlatformAdmin) {
    return (
      <main className="success-page">
        <section className="success-card">
          <div className="success-icon">🛡️</div>

          <h1>Administration de la plateforme</h1>

          <p className="success-description">
            L'espace de gestion des établissements sera connecté dans une
            prochaine étape.
          </p>
        </section>
      </main>
    );
  }

  // ==========================================
  // SCHOOL LOADING
  // ==========================================

  if (schoolLoading) {
    return (
      <div className="admin-loading">
        Chargement de l'établissement...
      </div>
    );
  }

  if (schoolError || !school) {
    return (
      <main className="success-page">
        <section className="success-card">
          <div className="success-icon">!</div>

          <h1>Établissement indisponible</h1>

          <p className="success-description">
            {schoolError || "Impossible de trouver cet établissement."}
          </p>
        </section>
      </main>
    );
  }

  // ==========================================
  // SCHOOL ADMIN
  // ==========================================

  if (isAdminPage) {
    return (
      <AdminRoute
        schoolId={school.school_id}
        schoolName={school.school_name}
      />
    );
  }

  // ==========================================
  // SCHOOL BRANDING
  // ==========================================

  const branded = (children: ReactNode) => (
    <div
      style={
        {
          "--school-primary": school.primary_color,
        } as CSSProperties
      }
    >
      {children}
    </div>
  );

  // ==========================================
  // TRACKING VIEW
  // ==========================================

  if (showTracking) {
    return branded(
      <TrackingView
        schoolSlug={school.school_slug}
        onBack={() => {
          window.location.hash = "#accueil";
        }}
      />,
    );
  }

  // ==========================================
  // SUCCESS VIEW
  // ==========================================

  if (reportNumber) {
    return branded(
      <SuccessView
        reportNumber={reportNumber}
        onReset={() => {
          setReportNumber(null);

          requestAnimationFrame(() => {
            scrollToReport();
          });
        }}
      />,
    );
  }

  // ==========================================
  // STUDENT PORTAL
  // ==========================================

  return branded(
    <main>
      <Header
        schoolName={school.school_name}
        logoUrl={school.logo_url}
        onScrollToReport={scrollToReport}
        onTrackReport={() => {
          window.location.hash = "#suivi";
          window.scrollTo({ top: 0 });
        }}
      />

      <Intro />

      <section
        ref={reportSectionRef}
        className="report-section highlight-section"
      >
        <ReportForm
          schoolSlug={school.school_slug}
          onSuccess={(trackingCode) => {
            setReportNumber(trackingCode);

            window.location.hash = "";
            window.scrollTo({
              top: 0,
              behavior: "smooth",
            });
          }}
        />

        <div className="report-intro">
          <p className="eyebrow">TU N'ES PAS SEUL(E)</p>

          <h2>Parle-nous de ce qui te pèse.</h2>

          <p>
            Aucun nom ne t'est demandé. Ton message sera traité avec toute
            l'attention requise.
          </p>

          <div className="mini-trust-list">
            {[
              ["Anonyme & Sécurisé", "Suivi par code unique."],
              ["Écoute attentive", "Pris en charge par l'administration."],
              ["Zéro jugement", "Chaque voix compte."],
            ].map(([title, text]) => (
              <div key={title}>
                <span>✓</span>

                <p>
                  <strong>{title}</strong>
                  <br />
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <TrustSection />

      <footer className="site-footer">
        <div>
          <strong>🛡️ {school.school_name}</strong>
          <span>Écoute · Protection · Action</span>
        </div>

        <p>
          Parce qu'un environnement scolaire sain est un droit pour chaque
          élève.
        </p>
      </footer>
    </main>,
  );
}
