import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import react from '@astrojs/react';

// Set base path for GitHub Pages deploy under repo name
const BASE = process.env.VITE_BASE || '/dreamhelpers-intake/';

export default defineConfig({
  site: 'https://dreamhelpers2025.github.io',
  base: BASE,
  integrations: [tailwind(), react()],
  vite: {
    define: {
      // Expose Supabase env vars to client bundle
      'import.meta.env.PUBLIC_SUPABASE_URL': JSON.stringify(process.env.PUBLIC_SUPABASE_URL || ''),
      'import.meta.env.PUBLIC_SUPABASE_ANON_KEY': JSON.stringify(process.env.PUBLIC_SUPABASE_ANON_KEY || ''),
    },
  },
});
