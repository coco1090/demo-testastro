/// <reference path="../.astro/types.d.ts" />

// Typed `import.meta.env` access. Every value here is optional at runtime
// (see .env.example): most features degrade to a "simulation mode" rather
// than crashing when their key is missing.
interface ImportMetaEnv {
  readonly ADMIN_PASSWORD: string;
  readonly RESEND_API_KEY: string;
  readonly CONTACT_INBOX_EMAIL: string;
  readonly STRIPE_SECRET_KEY: string;
  readonly STRIPE_WEBHOOK_SECRET: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Request-scoped values set by src/middleware.ts and read by src/layouts/Layout.astro.
declare namespace App {
  interface Locals {
    cspNonce: string;
  }
}
