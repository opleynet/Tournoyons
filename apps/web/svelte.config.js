import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { buildCspDirectives } from './csp.config.js';

export default {
  preprocess: vitePreprocess(),
  kit: {
    adapter: adapter(),
    csp: {
      mode: 'auto', // nonce/hash gérés par SvelteKit pour ses scripts de démarrage
      directives: buildCspDirectives({
        apiUrl: process.env.PUBLIC_API_URL,
        supabaseUrl: process.env.PUBLIC_SUPABASE_URL,
      }),
    },
  },
};
