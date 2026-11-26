import { createClient } from '@supabase/supabase-js';
import { IS_LOCAL_SANDBOX } from '../config/sandboxConfig';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const createDisabledSupabaseProxy = () => {
  const disabledResult = {
    data: null,
    error: new Error('Cloud sync is disabled in Local Sandbox preview mode.'),
  };
  const disabledCall = async () => disabledResult;
  const chain = new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === 'then') return (resolve) => Promise.resolve(disabledResult).then(resolve);
        return () => chain;
      },
    },
  );

  return {
    auth: {
      getSession: disabledCall,
      getUser: disabledCall,
      signInWithPassword: disabledCall,
      signUp: disabledCall,
      updateUser: disabledCall,
      resetPasswordForEmail: disabledCall,
      signOut: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    from: () => chain,
    rpc: disabledCall,
  };
};

if (!IS_LOCAL_SANDBOX && (!supabaseUrl || !supabaseAnonKey)) {
  console.error(
    'Missing Supabase environment variables. Please set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env file'
  );
}

export const supabase = IS_LOCAL_SANDBOX
  ? createDisabledSupabaseProxy()
  : createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });

console.log(IS_LOCAL_SANDBOX ? '[Supabase] disabled (local sandbox mode)' : '[Supabase] client initialized');