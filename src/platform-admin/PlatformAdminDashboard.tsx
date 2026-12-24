
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { platformSupabase } from "../lib/platformSupabase";
import "./platform-admin.css";

interface School {
  school_id: string;
  school_name: string;
  school_slug: string;
  active: boolean;
  created_at: string;
  logo_url: string | null;
  primary_color: string;
}

interface PlatformAdminDashboardProps {
  onLogout: () => void | Promise<void>;
}

interface FormState {
  name: string;
  slug: string;
  logo: string;
  color: string;
}

interface AdminAssignment {
  assigned_user_id: string;
  assigned_role: string;
  membership_active: boolean;
}

const DEFAULT_COLOR = "#2563EB";
const EMPTY_FORM: FormState = {
  name: "",
  slug: "",
  logo: "",
  color: DEFAULT_COLOR,
};

const RESERVED_SLUGS = [
  "platform-admin",
  "admin",
  "images",
  "assets",
  "api",
  "static",
  "login",
  "logout",
  "suivi",
  "accueil",
  "favicon",
  "robots",
  "sitemap",
];

const LOGO_BUCKET = "school-logos";
const MAX_LOGO_BYTES = 512 * 1024;

const LOGO_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

function createSlug(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function isValidSlug(value: string) {
  return (
    value.length >= 3 &&
    value.length <= 40 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
  );
}

function isValidLogo(value: string) {
  if (!value.trim()) return true;

  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function isValidColor(value: string) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function getErrorCode(err: unknown): string | undefined {
  if (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    typeof err.code === "string"
  ) {
    return err.code;
  }

  return undefined;
}

function getErrorMessage(err: unknown): string {
  if (
    typeof err === "object" &&
    err !== null &&
    "message" in err &&
    typeof err.message === "string"
  ) {
    return err.message;
  }

  return "";
}

function describeError(err: unknown, fallback: string): string {
  const code = getErrorCode(err);
  const message = getErrorMessage(err);

  if (code === "23505") {
    return "Ce slug est déjà utilisé par un autre établissement.";
  }

  if (code === "23514") {
    return "Une valeur est refusée par la base : slug réservé ou format invalide.";
  }

  if (code === "42501") {
    return "Action non autorisée pour ce compte.";
  }

  if (code === "P0002") {
    return "Aucun compte Supabase ne correspond à cette adresse. Créez ou invitez d'abord cet utilisateur dans Supabase Auth.";
  }

  if (message.toLowerCase().includes("not authorized")) {
    return "Action non autorisée pour ce compte.";
  }

  if (message.toLowerCase().includes("duplicate key")) {
    return "Cette valeur existe déjà.";
  }

  return fallback;
}

export default function PlatformAdminDashboard({
  onLogout,
}: PlatformAdminDashboardProps) {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busySchoolId, setBusySchoolId] = useState<string | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [query, setQuery] = useState("");

  const [formMode, setFormMode] = useState<null | "create" | School>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [unlockSlug, setUnlockSlug] = useState(false);

  const [toggleTarget, setToggleTarget] = useState<School | null>(null);
  const [typedName, setTypedName] = useState("");
  const [reason, setReason] = useState("");

  const [inviteTarget, setInviteTarget] = useState<School | null>(null);
  const [inviteEmail, setInviteEmail] = useState("");

  const formRef = useRef<HTMLFormElement>(null);
  const loadedOnce = useRef(false);

  const editing =
    formMode !== null && formMode !== "create" ? formMode : null;

  const loadSchools = useCallback(async () => {
    if (!loadedOnce.current) {
      setLoading(true);
    }

    try {
      const { data, error: rpcError } =
        await platformSupabase.rpc("list_platform_schools");

      if (rpcError) throw rpcError;

      setSchools((data ?? []) as School[]);
      loadedOnce.current = true;
      setError("");
    } catch (err) {
      console.error("Loading platform schools failed:", err);
      setError("Impossible de charger les établissements.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSchools();
  }, [loadSchools]);

  useEffect(() => {
    if (!success) return;

    const timer = window.setTimeout(() => setSuccess(""), 6000);
    return () => window.clearTimeout(timer);
  }, [success]);

  useEffect(() => {
    if (formMode) {
      formRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  }, [formMode]);

  function clearMessages() {
    setError("");
    setSuccess("");
  }

  function openCreate() {
    clearMessages();
    setToggleTarget(null);
    setInviteTarget(null);

    if (formMode === "create") {
      setFormMode(null);
      return;
    }

    setForm(EMPTY_FORM);
    setSlugTouched(false);
    setUnlockSlug(false);
    setFormMode("create");
  }

  function openEdit(school: School) {
    clearMessages();
    setToggleTarget(null);
    setInviteTarget(null);

    setForm({
      name: school.school_name,
      slug: school.school_slug,
      logo: school.logo_url ?? "",
      color: school.primary_color || DEFAULT_COLOR,
    });

    setSlugTouched(true);
    setUnlockSlug(false);
    setFormMode(school);
  }

  function closeForm() {
    setFormMode(null);
  }

  function handleNameChange(value: string) {
    setForm((previous) => ({
      ...previous,
      name: value,
      slug:
        !editing && !slugTouched
          ? createSlug(value)
          : previous.slug,
    }));
  }

  async function handleLogoFile(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    const extension = LOGO_TYPES[file.type];

    if (!extension) {
      setError("Le logo doit être une image PNG, JPEG ou WebP.");
      return;
    }

    if (file.size > MAX_LOGO_BYTES) {
      setError("Le logo ne doit pas dépasser 512 Ko.");
      return;
    }

    clearMessages();
    setUploading(true);

    try {
      const path = `logos/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await platformSupabase.storage
        .from(LOGO_BUCKET)
        .upload(path, file, {
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { data } = platformSupabase.storage
        .from(LOGO_BUCKET)
        .getPublicUrl(path);

      setForm((previous) => ({
        ...previous,
        logo: data.publicUrl,
      }));

      setSuccess("Logo envoyé avec succès.");
    } catch (err) {
      console.error("Logo upload failed:", err);
      setError("Impossible d'envoyer le logo. Réessayez.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmitForm(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (saving || uploading || !formMode) return;

    clearMessages();

    const name = form.name.trim();
    const slug = form.slug.trim().toLowerCase();
    const logo = form.logo.trim() || null;
    const color = form.color.trim();

    if (name.length < 2 || name.length > 120) {
      setError("Le nom doit contenir entre 2 et 120 caractères.");
      return;
    }

    if (!isValidSlug(slug)) {
      setError(
        "Le slug doit faire 3 à 40 caractères : minuscules, chiffres et tirets.",
      );
      return;
    }

    if (RESERVED_SLUGS.includes(slug)) {
      setError(
        "Ce slug est réservé par l'application. Choisissez-en un autre.",
      );
      return;
    }

    if (!isValidLogo(form.logo)) {
      setError("Le logo doit utiliser une adresse HTTPS valide.");
      return;
    }

    if (!isValidColor(color)) {
      setError("La couleur principale est invalide.");
      return;
    }

    setSaving(true);

    try {
      if (editing) {
        const { error: updateError } = await platformSupabase.rpc(
          "update_school_full",
          {
            p_school_id: editing.school_id,
            p_name: name,
            p_slug: slug,
            p_logo_url: logo,
            p_primary_color: color,
          },
        );

        if (updateError) throw updateError;

        setSuccess("Établissement mis à jour.");
      } else {
        const { error: createError } = await platformSupabase.rpc(
          "create_school",
          {
            p_name: name,
            p_slug: slug,
            p_logo_url: logo,
            p_primary_color: color,
          },
        );

        if (createError) throw createError;

        setSuccess(
          "Établissement créé. Pensez à attribuer son premier administrateur.",
        );
      }

      setFormMode(null);
      await loadSchools();
    } catch (err) {
      console.error("School save failed:", err);

      setError(
        describeError(
          err,
          editing
            ? "Impossible de modifier cet établissement."
            : "Création impossible. Vérifiez les informations.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // ACTIVATION / DÉSACTIVATION
  // ==========================================

  function requestToggle(school: School) {
    clearMessages();
    setFormMode(null);
    setInviteTarget(null);
    setTypedName("");
    setReason("");
    setToggleTarget(school);
  }

  async function confirmToggle() {
    if (!toggleTarget || busySchoolId) return;

    const school = toggleTarget;
    const deactivating = school.active;

    setBusySchoolId(school.school_id);
    clearMessages();

    try {
      const { data, error: rpcError } = await platformSupabase.rpc(
        "set_school_active",
        {
          p_school_id: school.school_id,
          p_active: !deactivating,
          p_reason: reason.trim() || null,
        },
      );

      if (rpcError) throw rpcError;

      if (data !== true) {
        throw new Error("La modification n'a pas été confirmée.");
      }

      setToggleTarget(null);

      setSuccess(
        deactivating
          ? "Établissement désactivé."
          : "Établissement réactivé.",
      );

      await loadSchools();
    } catch (err) {
      console.error("School activation change failed:", err);

      setError(
        describeError(
          err,
          "Impossible de modifier le statut de cet établissement.",
        ),
      );

      setToggleTarget(null);
    } finally {
      setBusySchoolId(null);
    }
  }

  // ==========================================
  // ATTRIBUTION D'UN ADMINISTRATEUR
  // ==========================================

  function requestInvite(school: School) {
    clearMessages();
    setFormMode(null);
    setToggleTarget(null);
    setInviteEmail("");
    setInviteTarget(school);
  }

  async function handleInvite(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!inviteTarget || saving || busySchoolId) return;

    const email = inviteEmail.trim().toLowerCase();

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Adresse email invalide.");
      return;
    }

    clearMessages();
    setSaving(true);

    try {
      const { data, error: inviteError } =
        await platformSupabase.rpc("invite_school_admin", {
          p_school_id: inviteTarget.school_id,
          p_email: email,
        });

      if (inviteError) throw inviteError;

      // invite_school_admin retourne TABLE(...), donc un tableau.
      const assignments = data as AdminAssignment[] | null;
      const assignment = assignments?.[0];

      if (!assignment?.assigned_user_id) {
        throw new Error(
          "La base n'a retourné aucune confirmation d'attribution.",
        );
      }

      if (!assignment.membership_active) {
        throw new Error(
          "L'administrateur a été trouvé, mais son accès n'est pas actif.",
        );
      }

      setSuccess(
        `${email} est maintenant administrateur de ${inviteTarget.school_name}.`,
      );

      setInviteTarget(null);
      setInviteEmail("");
    } catch (err) {
      console.error("Admin assignment failed:", err);

      setError(
        describeError(
          err,
          "Impossible d'attribuer cet administrateur. Vérifiez que le compte existe dans Supabase Auth.",
        ),
      );
    } finally {
      setSaving(false);
    }
  }

  // ==========================================
  // COPIE DU LIEN
  // ==========================================

  async function copySchoolLink(school: School) {
    const link = `${window.location.origin}/${school.school_slug}`;

    try {
      await navigator.clipboard.writeText(link);
      setError("");
      setSuccess(`Lien copié : ${link}`);
    } catch {
      setError(`Copie impossible. Lien : ${link}`);
    }
  }

  // ==========================================
  // RECHERCHE ET STATISTIQUES
  // ==========================================

  const filteredSchools = useMemo(() => {
    const text = query.trim().toLowerCase();

    if (!text) return schools;

    return schools.filter(
      (school) =>
        school.school_name.toLowerCase().includes(text) ||
        school.school_slug.toLowerCase().includes(text),
    );
  }, [schools, query]);

  const activeCount = schools.filter(
    (school) => school.active,
  ).length;

  const inactiveCount = schools.length - activeCount;

  const deactivating = toggleTarget?.active === true;

  const canConfirmToggle =
    !!toggleTarget &&
    (!deactivating ||
      typedName.trim() === toggleTarget.school_name);

  return (
    <main className="platform-dashboard">
      <header className="platform-dashboard-header">
        <div>
          <div className="platform-dashboard-brand">
            <span className="platform-dashboard-logo">🛡️</span>

            <div>
              <strong>SCHOOL PROBLEM HUB</strong>
              <small>PLATFORM MANAGEMENT</small>
            </div>
          </div>

          <h1>Gestion des établissements</h1>
          <p>
            Administrez les écoles enregistrées sur la plateforme.
          </p>
        </div>

        <button
          type="button"
          className="platform-logout-button"
          onClick={() => void onLogout()}
        >
          Se déconnecter
        </button>
      </header>

      <section className="platform-stats">
        <article className="platform-stat-card">
          <span>Total établissements</span>
          <strong>{schools.length}</strong>
        </article>

        <article className="platform-stat-card">
          <span>Actifs</span>
          <strong>{activeCount}</strong>
        </article>

        <article className="platform-stat-card">
          <span>Inactifs</span>
          <strong>{inactiveCount}</strong>
        </article>
      </section>

      <section className="platform-schools-section">
        <div className="platform-section-heading">
          <div>
            <h2>Établissements</h2>
            <p>
              Consultez et gérez les écoles de votre réseau.
            </p>
          </div>

          <button
            type="button"
            className="platform-primary-button"
            onClick={openCreate}
          >
            {formMode === "create"
              ? "Fermer"
              : "+ Ajouter une école"}
          </button>
        </div>

        {error && (
          <div className="platform-error" role="alert">
            {error}
          </div>
        )}

        {success && (
          <div className="platform-success" role="status">
            {success}
          </div>
        )}

        {formMode && (
          <form
            ref={formRef}
            className="platform-school-form"
            onSubmit={handleSubmitForm}
          >
            <h3>
              {editing
                ? `Modifier : ${editing.school_name}`
                : "Nouvel établissement"}
            </h3>

            <div className="platform-form-grid">
              <div className="platform-form-group">
                <label htmlFor="school-name">
                  Nom de l'école
                </label>

                <input
                  id="school-name"
                  value={form.name}
                  maxLength={120}
                  onChange={(event) =>
                    handleNameChange(event.target.value)
                  }
                  placeholder="Ex. Institut..."
                  required
                  disabled={saving}
                />
              </div>

              <div className="platform-form-group">
                <label htmlFor="school-slug">
                  Slug / URL
                </label>

                <input
                  id="school-slug"
                  value={form.slug}
                  maxLength={40}
                  onChange={(event) => {
                    setSlugTouched(true);

                    setForm((previous) => ({
                      ...previous,
                      slug: event.target.value.toLowerCase(),
                    }));
                  }}
                  placeholder="institut-exemple"
                  required
                  disabled={saving || (!!editing && !unlockSlug)}
                />

                <small>
                  Adresse publique : /
                  {form.slug || "institut-exemple"}
                </small>

                {editing && (
                  <label className="platform-inline-check">
                    <input
                      type="checkbox"
                      checked={unlockSlug}
                      onChange={(event) =>
                        setUnlockSlug(event.target.checked)
                      }
                      disabled={saving}
                    />
                    Modifier le slug (avancé)
                  </label>
                )}

                {editing && unlockSlug && (
                  <small className="platform-warning-text">
                    ⚠️ L'ancien lien cessera de fonctionner
                    immédiatement : affiches, QR codes, lettres et
                    vidéos qui le contiennent seront cassés.
                  </small>
                )}
              </div>

              <div className="platform-form-group">
                <label htmlFor="school-logo-file">
                  Logo (PNG, JPEG ou WebP, 512 Ko max)
                </label>

                <input
                  id="school-logo-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoFile}
                  disabled={saving || uploading}
                />

                {uploading && (
                  <small>Envoi du logo...</small>
                )}

                {form.logo && !uploading && (
                  <div className="platform-logo-preview">
                    <img
                      src={form.logo}
                      alt="Aperçu du logo"
                    />

                    <button
                      type="button"
                      className="platform-link-button"
                      onClick={() =>
                        setForm((previous) => ({
                          ...previous,
                          logo: "",
                        }))
                      }
                      disabled={saving}
                    >
                      Retirer
                    </button>
                  </div>
                )}
              </div>

              <div className="platform-form-group">
                <label htmlFor="school-color">
                  Couleur principale
                </label>

                <input
                  id="school-color"
                  type="color"
                  value={form.color}
                  onChange={(event) =>
                    setForm((previous) => ({
                      ...previous,
                      color: event.target.value,
                    }))
                  }
                  disabled={saving}
                />
              </div>
            </div>

            <div className="platform-form-actions">
              <button
                type="submit"
                className="platform-primary-button"
                disabled={saving || uploading}
              >
                {saving
                  ? "Enregistrement..."
                  : editing
                    ? "Enregistrer"
                    : "Créer l'établissement"}
              </button>

              <button
                type="button"
                className="platform-secondary-button"
                onClick={closeForm}
                disabled={saving || uploading}
              >
                Annuler
              </button>
            </div>
          </form>
        )}

        {inviteTarget && (
          <form
            className="platform-school-form"
            onSubmit={handleInvite}
          >
            <h3>
              Attribuer un administrateur :{" "}
              {inviteTarget.school_name}
            </h3>

            <p>
              Le compte doit déjà exister dans Supabase Auth.
              Si nécessaire, invitez d'abord cette personne depuis
              Supabase → Authentication → Users.
            </p>

            <div className="platform-form-group">
              <label htmlFor="invite-email">
                Adresse email du compte
              </label>

              <input
                id="invite-email"
                type="email"
                value={inviteEmail}
                onChange={(event) =>
                  setInviteEmail(event.target.value)
                }
                placeholder="directeur@ecole.com"
                required
                disabled={saving}
              />
            </div>

            <div className="platform-form-actions">
              <button
                type="submit"
                className="platform-primary-button"
                disabled={saving}
              >
                {saving
                  ? "Attribution..."
                  : "Attribuer cet administrateur"}
              </button>

              <button
                type="button"
                className="platform-secondary-button"
                onClick={() => setInviteTarget(null)}
                disabled={saving}
              >
                Annuler
              </button>
            </div>
          </form>
        )}

        {schools.length > 0 && (
          <div className="platform-toolbar">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Rechercher une école ou un slug..."
              aria-label="Rechercher un établissement"
            />
          </div>
        )}

        {loading ? (
          <div className="platform-empty-state">
            Chargement des établissements...
          </div>
        ) : error && !loadedOnce.current ? (
          <div className="platform-empty-state">
            Impossible de charger les établissements.
            <button
              type="button"
              className="platform-secondary-button"
              onClick={() => void loadSchools()}
            >
              Réessayer
            </button>
          </div>
        ) : schools.length === 0 ? (
          <div className="platform-empty-state">
            <span>🏫</span>
            <h3>Aucun établissement pour le moment</h3>
            <p>
              Ajoutez votre premier établissement pour commencer.
            </p>
          </div>
        ) : filteredSchools.length === 0 ? (
          <div className="platform-empty-state">
            Aucun résultat.
          </div>
        ) : (
          <div className="platform-school-list">
            {filteredSchools.map((school) => (
              <article
                className="platform-school-card"
                key={school.school_id}
              >
                <div className="platform-school-identity">
                  {school.logo_url ? (
                    <img
                      src={school.logo_url}
                      alt=""
                      className="platform-school-logo"
                    />
                  ) : (
                    <div
                      className="platform-school-logo-placeholder"
                      style={{
                        backgroundColor:
                          school.primary_color || DEFAULT_COLOR,
                      }}
                    >
                      {school.school_name.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <div className="platform-school-details">
                    <h3>{school.school_name}</h3>
                    <span>/{school.school_slug}</span>

                    <small>
                      Créé le{" "}
                      {new Date(
                        school.created_at,
                      ).toLocaleDateString("fr-FR")}
                    </small>
                  </div>
                </div>

                <div className="platform-school-actions">
                  <span
                    className={
                      school.active
                        ? "platform-status platform-status-active"
                        : "platform-status platform-status-inactive"
                    }
                  >
                    {school.active ? "Actif" : "Inactif"}
                  </span>

                  <button
                    type="button"
                    className="platform-secondary-button"
                    onClick={() => void copySchoolLink(school)}
                  >
                    🔗 Copier le lien
                  </button>

                  <button
                    type="button"
                    className="platform-secondary-button"
                    onClick={() => requestInvite(school)}
                    disabled={
                      Boolean(busySchoolId) || saving
                    }
                  >
                    Attribuer un admin
                  </button>

                  <button
                    type="button"
                    className="platform-secondary-button"
                    onClick={() => openEdit(school)}
                    disabled={
                      Boolean(busySchoolId) || saving
                    }
                  >
                    Modifier
                  </button>

                  <button
                    type="button"
                    className={
                      school.active
                        ? "platform-danger-button"
                        : "platform-activate-button"
                    }
                    onClick={() => requestToggle(school)}
                    disabled={
                      Boolean(busySchoolId) || saving
                    }
                  >
                    {school.active
                      ? "Désactiver"
                      : "Réactiver"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {toggleTarget && (
        <div className="platform-modal-backdrop">
          <div
            className="platform-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="toggle-title"
          >
            <h3 id="toggle-title">
              {deactivating ? "Désactiver" : "Réactiver"}{" "}
              {toggleTarget.school_name}
            </h3>

            {deactivating ? (
              <>
                <p>
                  Les élèves ne pourront{" "}
                  <strong>
                    plus envoyer de signalement
                  </strong>{" "}
                  et l'administration de l'école perdra l'accès
                  à son espace tant qu'elle restera désactivée.
                </p>

                <label htmlFor="toggle-name">
                  Tapez{" "}
                  <strong>{toggleTarget.school_name}</strong>{" "}
                  pour confirmer
                </label>

                <input
                  id="toggle-name"
                  value={typedName}
                  onChange={(event) =>
                    setTypedName(event.target.value)
                  }
                  autoComplete="off"
                />
              </>
            ) : (
              <p>
                L'espace de l'école sera de nouveau accessible.
              </p>
            )}

            <label htmlFor="toggle-reason">
              Motif (conservé dans le journal)
            </label>

            <input
              id="toggle-reason"
              value={reason}
              maxLength={200}
              onChange={(event) =>
                setReason(event.target.value)
              }
              placeholder="Ex. contrat terminé, impayé, demande de l'école..."
            />

            <div className="platform-form-actions">
              <button
                type="button"
                className={
                  deactivating
                    ? "platform-danger-button"
                    : "platform-activate-button"
                }
                onClick={() => void confirmToggle()}
                disabled={
                  !canConfirmToggle ||
                  Boolean(busySchoolId)
                }
              >
                {busySchoolId
                  ? "Patientez..."
                  : deactivating
                    ? "Désactiver"
                    : "Réactiver"}
              </button>

              <button
                type="button"
                className="platform-secondary-button"
                onClick={() => setToggleTarget(null)}
                disabled={Boolean(busySchoolId)}
              >
                Annuler
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="platform-dashboard-footer">
        School Problem Hub · Administration de la plateforme
      </footer>
    </main>
  );
}
