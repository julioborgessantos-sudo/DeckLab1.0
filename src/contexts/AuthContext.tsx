import type { Session, User } from '@supabase/supabase-js';
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigError,
} from '../lib/supabase';

interface AuthActionResult {
  error: string | null;
  needsEmailConfirmation?: boolean;
}

interface AuthContextValue {
  isConfigured: boolean;
  configError: string | null;
  loading: boolean;
  session: Session | null;
  user: User | null;
  signIn: (email: string, password: string) => Promise<AuthActionResult>;
  signUp: (email: string, password: string) => Promise<AuthActionResult>;
  signOut: () => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function translateAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (normalized.includes('invalid login credentials')) {
    return 'E-mail ou senha inválidos.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Confirme seu e-mail antes de entrar (ou desative a confirmação por e-mail nas configurações do Supabase Auth para testes).';
  }
  if (normalized.includes('user already registered')) {
    return 'Este e-mail já está cadastrado. Use a opção Entrar.';
  }
  if (normalized.includes('signups not allowed')) {
    return 'O cadastro de novos usuários está desativado neste projeto Supabase (Authentication -> Providers -> Email).';
  }
  if (normalized.includes('unable to validate email')) {
    return 'O formato do e-mail foi recusado pelo Supabase.';
  }
  if (normalized.includes('password should be at least')) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }
  if (normalized.includes('rate limit') || normalized.includes('too many requests')) {
    return 'Limite de requisições ou envio de e-mails atingido no Supabase. Aguarde alguns minutos e tente novamente.';
  }
  if (normalized.includes('invalid path specified in request url')) {
    return 'A variável VITE_SUPABASE_URL está com um caminho inválido. Use apenas a URL base do projeto em Project Settings -> API (ex.: https://seuprojeto.supabase.co), sem /dashboard ou /auth/v1.';
  }
  if (normalized.includes('invalid api key') || normalized.includes('apikey')) {
    return 'Chave VITE_SUPABASE_ANON_KEY inválida ou recusada pelo projeto Supabase.';
  }
  if (
    normalized.includes('failed to fetch') ||
    normalized.includes('networkerror') ||
    normalized.includes('fetch')
  ) {
    return 'Não foi possível alcançar o servidor do Supabase. Verifique VITE_SUPABASE_URL, sua conexão ou se o projeto no Supabase está pausado.';
  }
  return `Erro de autenticação: ${message}`;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setSession(data.session ?? null);
      })
      .catch(() => {
        if (!mounted) return;
        setSession(null);
      })
      .finally(() => {
        if (!mounted) return;
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession((prev) => {
        if (
          prev?.access_token === nextSession?.access_token &&
          prev?.user?.id === nextSession?.user?.id
        ) {
          return prev;
        }
        return nextSession;
      });
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (
    email: string,
    password: string,
  ): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        error:
          supabaseConfigError ??
          'Supabase ainda não está configurado neste ambiente.',
      };
    }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        return { error: translateAuthError(error.message) };
      }
      if (data.session) {
        setSession(data.session);
      }
      return { error: null };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro inesperado de rede.';
      return { error: translateAuthError(message) };
    }
  };

  const signUp = async (
    email: string,
    password: string,
  ): Promise<AuthActionResult> => {
    if (!supabase) {
      return {
        error:
          supabaseConfigError ??
          'Supabase ainda não está configurado neste ambiente.',
      };
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) {
        return { error: translateAuthError(error.message) };
      }
      // Quando confirmação por e-mail está ativa e o e-mail já existe, o Supabase retorna identities vazio
      if (
        data.user &&
        Array.isArray(data.user.identities) &&
        data.user.identities.length === 0
      ) {
        return {
          error:
            'Este e-mail já possui cadastro. Tente entrar na aba Entrar ou verifique sua caixa de entrada.',
        };
      }
      if (data.session) {
        setSession(data.session);
      }
      return {
        error: null,
        needsEmailConfirmation: !data.session,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro inesperado de rede.';
      return { error: translateAuthError(message) };
    }
  };

  const signOut = async (): Promise<{ error: string | null }> => {
    if (!supabase) return { error: null };
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        return { error: 'Não foi possível encerrar a sessão agora.' };
      }
      setSession(null);
      return { error: null };
    } catch {
      return { error: 'Falha de conexão ao encerrar a sessão.' };
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isConfigured: isSupabaseConfigured,
        configError: supabaseConfigError,
        loading,
        session,
        user: session?.user ?? null,
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth deve ser utilizado dentro de AuthProvider.');
  }
  return ctx;
}
