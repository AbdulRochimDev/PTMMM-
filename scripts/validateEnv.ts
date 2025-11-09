import { z } from 'zod';

// Feature flag: TELEMETRY_TARGET = 'sheets' | 'supabase' (default: sheets)
// Conditional validation:
// - sheets: require GS_WEBAPP_URL, GS_WEBAPP_TOKEN
// - supabase: require SUPABASE_URL, SUPABASE_SERVICE_ROLE
// Client-facing NEXT_PUBLIC_* are optional in sheets-only mode.
const BaseSchema = z.object({
  TELEMETRY_TARGET: z.enum(['sheets', 'supabase']).default('sheets'),

  // Client env (optional depending on features)
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(10).optional(),

  // Supabase (server-only)
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE: z.string().min(20).optional(),

  // Google Apps Script Web App
  GS_WEBAPP_URL: z.string().url().optional(),
  GS_WEBAPP_TOKEN: z.string().min(12).optional(),

  // Ingest token (server-only)
  IOT_INGEST_TOKEN: z.string().min(24).optional(),

  // Misc
  RATE_LIMIT_LIMIT: z.string().optional(),
  RATE_LIMIT_WINDOW: z.string().optional(),
  RATE_LIMIT_MAX: z.string().optional(),
  RATE_LIMIT_WINDOW_S: z.string().optional(),
  PUBLIC_LOCATION_DELAY_MIN: z.string().default('10'),
  PUBLIC_COORD_DECIMALS: z.string().default('3'),
  NEXT_DISABLE_WEBPACK_CACHE: z.string().optional(),

  // Sync feature flags
  SYNC_SHEETS_TO_SUPABASE: z.enum(['true','false']).default('false').optional(),
  SYNC_SUPABASE_TO_SHEETS: z.enum(['true','false']).default('false').optional(),
  SYNC_PUSH_BATCH_SIZE: z.string().optional(),
  SYNC_PULL_TIMEOUT_S: z.string().optional(),
  AUDIT_TO_SUPABASE: z.enum(['true','false']).default('false').optional(),

  // Per-driver rate limit
  RATE_LIMIT_DRIVER_LIMIT: z.string().optional(),
  RATE_LIMIT_DRIVER_WINDOW: z.string().optional(),
  RATE_LIMIT_DRIVER_MAX: z.string().optional(),
  RATE_LIMIT_DRIVER_WINDOW_S: z.string().optional(),
});

export function validateEnv(){
  const env = BaseSchema.parse(process.env);
  if (env.TELEMETRY_TARGET === 'sheets') {
    if (!env.GS_WEBAPP_URL || !env.GS_WEBAPP_TOKEN) {
      throw new Error('Konfigurasi tidak lengkap (sheets): GS_WEBAPP_URL/GS_WEBAPP_TOKEN wajib di-set.');
    }
    // In sheets mode, Supabase server envs are not required.
  } else {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE) {
      throw new Error('Konfigurasi tidak lengkap (supabase): SUPABASE_URL/SUPABASE_SERVICE_ROLE wajib di-set.');
    }
    if (!env.IOT_INGEST_TOKEN) {
      throw new Error('Konfigurasi tidak lengkap (supabase): IOT_INGEST_TOKEN wajib di-set untuk otorisasi Bearer.');
    }
  }

  // Normalisasi env rate limit (menerima nama lama/baru)
  const limit = Number(env.RATE_LIMIT_LIMIT || env.RATE_LIMIT_MAX || '60');
  const windowSec = Number(env.RATE_LIMIT_WINDOW || env.RATE_LIMIT_WINDOW_S || '60');
  if (!Number.isFinite(limit) || !Number.isFinite(windowSec)) {
    throw new Error('RATE_LIMIT_* harus angka yang valid (contoh: RATE_LIMIT_LIMIT=60, RATE_LIMIT_WINDOW=60).');
  }

  // Validasi rate limit per-driver (opsional, gunakan default aman jika kosong)
  const dLimit = Number(env.RATE_LIMIT_DRIVER_LIMIT || env.RATE_LIMIT_DRIVER_MAX || '60');
  const dWindow = Number(env.RATE_LIMIT_DRIVER_WINDOW || env.RATE_LIMIT_DRIVER_WINDOW_S || '60');
  if (!Number.isFinite(dLimit) || !Number.isFinite(dWindow)) {
    throw new Error('RATE_LIMIT_DRIVER_* harus angka yang valid (contoh: RATE_LIMIT_DRIVER_LIMIT=30, RATE_LIMIT_DRIVER_WINDOW=60).');
  }

  // Validasi sync TTL/batch (opsional; gunakan default aman bila kosong)
  const batch = Number(env.SYNC_PUSH_BATCH_SIZE || '100');
  const pullTtl = Number(env.SYNC_PULL_TIMEOUT_S || '30');
  if (batch < 1 || batch > 1000) {
    throw new Error('SYNC_PUSH_BATCH_SIZE harus antara 1..1000');
  }
  if (pullTtl < 5 || pullTtl > 120) {
    throw new Error('SYNC_PULL_TIMEOUT_S harus antara 5..120 detik');
  }

  // Validasi PUBLIC_* (client-safe; tidak rahasia)
  const delayMin = Number(env.PUBLIC_LOCATION_DELAY_MIN);
  if (!Number.isFinite(delayMin) || Math.floor(delayMin) !== delayMin || delayMin < 1 || delayMin > 300) {
    throw new Error('PUBLIC_LOCATION_DELAY_MIN harus integer antara 1..300 (detik). Contoh: PUBLIC_LOCATION_DELAY_MIN=10');
  }
  const coordDecimals = Number(env.PUBLIC_COORD_DECIMALS);
  if (!Number.isFinite(coordDecimals) || Math.floor(coordDecimals) !== coordDecimals || coordDecimals < 0 || coordDecimals > 6) {
    throw new Error('PUBLIC_COORD_DECIMALS harus integer antara 0..6. Contoh: PUBLIC_COORD_DECIMALS=3');
  }

  // Validasi flag audit
  if (env.AUDIT_TO_SUPABASE && !['true','false'].includes(env.AUDIT_TO_SUPABASE)) {
    throw new Error('AUDIT_TO_SUPABASE harus "true" atau "false".');
  }
}
