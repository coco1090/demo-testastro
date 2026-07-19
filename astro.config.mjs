// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';

// https://astro.build/config
export default defineConfig({
  // TODO: remplacer par le vrai nom de domaine une fois acheté/configuré.
  site: 'https://cabinet-dupont.example.com',
  // Rendu à la demande partout : nécessaire pour que le middleware de sécurité
  // (headers CSP, X-Frame-Options...) s'applique à toutes les pages, pas seulement
  // à la route API. Le contenu étant statique, le coût de rendu par requête est négligeable.
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  vite: {
    plugins: [tailwindcss()],
    build: {
      // Empêche Vite d'intégrer les petits scripts directement dans le HTML :
      // un script inliné sans nonce viole notre CSP stricte (script-src 'self' + nonce).
      // Ce bug n'apparaît qu'au build de production, jamais en `astro dev`.
      assetsInlineLimit: 0
    }
  }
});