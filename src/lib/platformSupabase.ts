import { createClient } from "@supabase/supabase-js";

// Client dédié à l'administration de la plateforme.
// Son propre storageKey = sa propre session : se connecter ou se déconnecter ici
// n'affecte JAMAIS une session d'administrateur d'école ouverte dans un autre onglet.
//
// ⚠️ Vérifie les noms de tes variables d'environnement (voir lib/supabase.ts).
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

export const platformSupabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storageKey: "sph-platform-auth",
    persistSession: true,
    autoRefreshToken: true,
  },
});
