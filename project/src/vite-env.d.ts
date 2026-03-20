/// <reference types="vite/client" />

/** Optional JWT used only for `fetch` to Edge Functions when anon key is `sb_publishable_...`. */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_FUNCTIONS_JWT?: string;
}
