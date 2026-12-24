import { useState } from "react";
import type { FormEvent } from "react";
import "./sales.css";

// ⚠️ À mettre à jour à la main quand une école s'inscrit.
const PLACES_TOTAL = 10;
const PLACES_LEFT = 9;

// Numéro WhatsApp au format international, sans « + » ni espaces.
const WHATSAPP_NUMBER = "243823098304";

const PAIN = [
  { icon: "🏫", title: "Dans la cour", text: "Un élève est moqué chaque jour. Il n’en parle à personne." },
  { icon: "🚪", title: "Dans le couloir", text: "Un autre a peur de passer à certains endroits. Il se tait." },
  { icon: "👤", title: "En classe", text: "Un troisième sait qu’un adulte dépasse les limites. Il ne dira rien." },
];

const STEPS = [
  { title: "L’élève signale", text: "En 2 minutes, depuis son téléphone. Sans compte, sans nom." },
  { title: "Le formulaire guide", text: "Quoi, où, quand, qui : vous recevez un dossier exploitable, pas un simple « il m’embête »." },
  { title: "Votre équipe enquête vite", text: "Les détails sont déjà là : moins de questions, moins d’allers-retours, des enquêtes plus courtes." },
  { title: "Les urgences passent en premier", text: "Notification immédiate. Vous traitez, notez en privé, et l’élève suit l’avancement avec son code secret." },
];

const BENEFITS = [
  { icon: "🤝", title: "Des parents reconnaissants", text: "Le jour où l’école découvre ce que leur enfant n’osait pas dire, et agit, ils s’en souviennent." },
  { icon: "🔒", title: "Réglé en interne", text: "Vous traitez les problèmes calmement, avant qu’ils deviennent des affaires publiques qui abîment votre réputation." },
  { icon: "⚖️", title: "Une discipline plus efficace", text: "Des dossiers clairs, des enquêtes courtes, des cas urgents jamais oubliés." },
  { icon: "⭐", title: "Une école qui inspire confiance", text: "Vos élèves savent qu’on les écoute. Vos parents le savent aussi." },
  { icon: "🎁", title: "Zéro coût, zéro risque", text: "100 % gratuit, et nous nous occupons de l’installation." },
];

const FAQ = [
  { q: "Ça va remplacer notre discipline ?", a: "Non. SPH ne punit personne et ne décide de rien. C’est un canal d’information vers votre équipe, qui reste seule maîtresse des décisions, des entretiens et des sanctions." },
  { q: "Ça va faire croire que nous avons des problèmes ?", a: "Toutes les écoles en ont. Ce qui distingue une bonne école, c’est de les découvrir en premier. Les signalements restent internes." },
  { q: "Et les faux signalements ?", a: "Vous jugez chaque dossier avant d’agir, et le système vous signale quand un même nom revient plusieurs fois." },
  { q: "Qui voit les messages ?", a: "Uniquement les personnes que vous autorisez dans votre école." },
  { q: "Nous avons déjà Yekola.", a: "SPH est complémentaire : Yekola gère la scolarité, SPH donne la parole aux élèves." },
  { q: "Combien ça coûte ?", a: "Rien. Le logiciel est 100 % gratuit." },
  { q: "C’est compliqué à lancer ?", a: "Non. Nous nous occupons de la configuration, de la vidéo tutoriel et du discours de lancement." },
];

const INCLUDED = [
  "Installation et configuration de votre espace",
  "Votre lien personnalisé pour les élèves",
  "Vidéo tutoriel pour expliquer le site",
  "Discours de lancement pour votre école",
];

export default function SalesPage() {
  const [school, setSchool] = useState("");
  const [commune, setCommune] = useState("");
  const [director, setDirector] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!school.trim() || !director.trim() || !phone.trim()) {
      setError("Indiquez le nom de l’école, le directeur et un numéro de téléphone.");
      return;
    }

    setError("");

    const message =
      `Bonjour, je souhaite réserver une place pour mon école parmi les ${PLACES_TOTAL} écoles pilotes de School Problem Hub.\n` +
      `École : ${school.trim()}\n` +
      `Commune : ${commune.trim() || "—"}\n` +
      `Directeur(trice) : ${director.trim()}\n` +
      `Téléphone : ${phone.trim()}`;

    window.open(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener",
    );
  }

  const taken = PLACES_TOTAL - PLACES_LEFT;

  return (
    <div className="sales-page">
      <header className="sales-header">
        <div className="sales-wrap sales-header-inner">
          <span className="sales-logo">🛡️ School Problem Hub</span>
          <a className="sales-btn sales-btn-small" href="#reserver">
            Réserver ma place
          </a>
        </div>
      </header>

      <main>
        {/* 1. HERO */}
        <section className="sales-hero">
          <div className="sales-wrap sales-hero-grid">
            <div>
              <p className="sales-badge">
                {PLACES_LEFT} places restantes sur {PLACES_TOTAL} écoles pilotes
              </p>

              <h1>Soyez la première école à savoir ce que vos élèves n’osent pas dire.</h1>

              <p className="sales-lead">
                School Problem Hub aide votre équipe de discipline à agir vite,
                avant qu’un problème ne devienne public. <strong>100 % gratuit.</strong>
              </p>

              <a className="sales-btn" href="#reserver">
                Demander l’implémentation gratuite
              </a>

              <ul className="sales-chips">
                <li>100 % gratuit</li>
                <li>Anonyme pour l’élève</li>
                <li>Installé pour vous</li>
              </ul>
            </div>

            <div className="sales-phone" aria-hidden="true">
              <div className="sales-phone-screen">
                <small>Étape 1 sur 3</small>
                <div className="sales-phone-bar"><span /></div>
                <strong>De quel type de situation s’agit-il ?</strong>
                <p>🔒 Anonyme : aucun compte, aucun nom demandé.</p>
                <div className="sales-tile selected">👥 Harcèlement entre élèves</div>
                <div className="sales-tile">⚠️ Violence ou menaces</div>
                <div className="sales-tile">⚖️ Discrimination ou exclusion</div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. DOULEUR */}
        <section className="sales-section sales-alt">
          <div className="sales-wrap">
            <h2>Ils souffrent en silence. Vous l’apprenez trop tard.</h2>

            <div className="sales-grid sales-grid-3">
              {PAIN.map((item) => (
                <article className="sales-card" key={item.title}>
                  <span className="sales-icon">{item.icon}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>

            <p className="sales-quote">« Pourquoi l’école ne savait-elle pas ? »</p>
          </div>
        </section>

        {/* 3. RECADRAGE */}
        <section className="sales-section">
          <div className="sales-wrap">
            <h2>Le silence n’est pas la preuve que tout va bien.</h2>
            <p className="sales-center">
              C’est la preuve que vos élèves n’ont pas de moyen sûr de parler.
            </p>

            <div className="sales-grid sales-grid-2">
              <article className="sales-card sales-without">
                <h3>Sans SPH</h3>
                <ul>
                  <li>Le silence et les rumeurs</li>
                  <li>Une découverte tardive</li>
                  <li>Des parents qui apprennent avant vous</li>
                </ul>
              </article>

              <article className="sales-card sales-with">
                <h3>Avec SPH</h3>
                <ul>
                  <li>L’information à temps</li>
                  <li>Des dossiers clairs et complets</li>
                  <li>La décision reste à votre équipe</li>
                </ul>
              </article>
            </div>

            <p className="sales-highlight">
              SPH ne remplace pas votre discipline : il l’équipe.
            </p>
          </div>
        </section>

        {/* 4. COMMENT ÇA MARCHE */}
        <section className="sales-section sales-alt">
          <div className="sales-wrap">
            <h2>Comment ça marche</h2>

            <ol className="sales-grid sales-grid-4 sales-steps">
              {STEPS.map((item, index) => (
                <li className="sales-card" key={item.title}>
                  <span className="sales-step-number">{index + 1}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </li>
              ))}
            </ol>

            <p className="sales-center">
              <a className="sales-btn" href="#reserver">Réserver ma place</a>
            </p>
          </div>
        </section>

        {/* 5. DOSSIER CLAIR */}
        <section className="sales-section">
          <div className="sales-wrap sales-dossier-grid">
            <div>
              <h2>Un dossier clair, en un coup d’œil.</h2>
              <p>
                Les détails demandés à l’élève sont déjà là : votre équipe
                enquête plus vite, sans repartir de zéro.
              </p>
            </div>

            <div className="sales-dossier" aria-hidden="true">
              <div className="sales-dossier-top">
                <strong>SCH-A1B2C3D4</strong>
                <span className="sales-urgent">URGENT</span>
              </div>
              <dl>
                <dt>Catégorie</dt><dd>Harcèlement</dd>
                <dt>Lieu</dt><dd>Cour de récréation</dd>
                <dt>Date</dt><dd>12 décembre</dd>
                <dt>Personne concernée</dt><dd>Élève de 4ème</dd>
              </dl>
            </div>
          </div>
        </section>

        {/* 6. BÉNÉFICES */}
        <section className="sales-section sales-alt">
          <div className="sales-wrap">
            <h2>Ce que votre école y gagne</h2>

            <div className="sales-grid sales-grid-3">
              {BENEFITS.map((item) => (
                <article className="sales-card" key={item.title}>
                  <span className="sales-icon">{item.icon}</span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>

            <p className="sales-center">
              <a className="sales-btn" href="#reserver">Demander l’implémentation gratuite</a>
            </p>
          </div>
        </section>

        {/* 7. FAQ */}
        <section className="sales-section">
          <div className="sales-wrap sales-narrow">
            <h2>Vos questions</h2>

            {FAQ.map((item) => (
              <details className="sales-faq" key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 8-9. OFFRE + CONTACT */}
        <section className="sales-section sales-offer" id="reserver">
          <div className="sales-wrap sales-narrow">
            <h2>{PLACES_TOTAL} écoles pilotes. Gratuit.</h2>
            <p className="sales-center">
              100 % gratuit, sans abonnement. Nous installons SPH pour vous
              pendant notre phase de lancement.
            </p>

            <div className="sales-progress" role="img"
              aria-label={`${taken} école sur ${PLACES_TOTAL} déjà inscrite`}>
              <div style={{ width: `${(taken / PLACES_TOTAL) * 100}%` }} />
            </div>
            <p className="sales-places">{PLACES_LEFT} places restantes</p>

            <ul className="sales-included">
              {INCLUDED.map((item) => (
                <li key={item}>✓ {item}</li>
              ))}
            </ul>

            <form className="sales-form" onSubmit={handleSubmit}>
              <label>
                Nom de l’école *
                <input value={school} onChange={(e) => setSchool(e.target.value)} />
              </label>
              <label>
                Commune
                <input value={commune} onChange={(e) => setCommune(e.target.value)} />
              </label>
              <label>
                Nom du directeur / de la directrice *
                <input value={director} onChange={(e) => setDirector(e.target.value)} />
              </label>
              <label>
                Téléphone / WhatsApp *
                <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </label>

              {error && <p className="sales-error" role="alert">{error}</p>}

              <button className="sales-btn" type="submit">
                💬 Réserver ma place sur WhatsApp
              </button>
            </form>

            <p className="sales-closing">
              Les parents jugent une école à ce qu’elle sait, et à ce qu’elle fait
              quand elle le sait. Soyez l’école qui sait en premier.
            </p>
          </div>
        </section>
      </main>

      <footer className="sales-footer">
        <div className="sales-wrap">
          <strong>🛡️ School Problem Hub</strong>
          <span>Écoute · Protection · Action — © 2026</span>
        </div>
      </footer>
    </div>
  );
}
