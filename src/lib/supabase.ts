import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function sanitizeEnvValue(value: string | undefined): string {
  if (!value) return '';
  return value.trim().replace(/^["']|["']$/g, '');
}

const rawUrl = sanitizeEnvValue(import.meta.env.VITE_SUPABASE_URL);
const rawAnonKey = sanitizeEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

function validateSupabaseConfig(
  url: string,
  anonKey: string,
): { valid: boolean; normalizedUrl: string; error: string | null } {
  if (!url || !anonKey) {
    return { valid: false, normalizedUrl: '', error: null };
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      error:
        'VITE_SUPABASE_URL não é uma URL válida. Confira o valor em .env.local (ex.: https://seuprojeto.supabase.co).',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      normalizedUrl: '',
      error:
        'VITE_SUPABASE_URL precisa começar com https:// (ex.: https://seuprojeto.supabase.co).',
    };
  }

  if (
    parsed.hostname === 'supabase.com' ||
    parsed.hostname.endsWith('.supabase.com')
  ) {
    const match = parsed.pathname.match(/\/project\/([a-z0-9]+)/i);
    const projectHint = match
      ? `https://${match[1]}.supabase.co`
      : 'https://SEU-ID.supabase.co';
    return {
      valid: false,
      normalizedUrl: '',
      error: `VITE_SUPABASE_URL está apontando para o painel do Supabase (${parsed.hostname}). Use a Project URL encontrada em Project Settings -> API (formato: ${projectHint}).`,
    };
  }

  // Para domínios *.supabase.co, normaliza para a origem (remove caminhos extras acidentais como /auth/v1 ou /rest/v1)
  const normalizedUrl = parsed.hostname.endsWith('.supabase.co')
    ? parsed.origin
    : url.replace(/\/+$/, '');

  return { valid: true, normalizedUrl, error: null };
}

const configCheck = validateSupabaseConfig(rawUrl, rawAnonKey);

export const isSupabaseConfigured = configCheck.valid;
export const supabaseConfigError = configCheck.error;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(configCheck.normalizedUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
