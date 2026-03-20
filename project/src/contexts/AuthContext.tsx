import { createContext, useContext, useEffect, useState } from 'react';
import { User as SupabaseUser, Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { User, SelfDecodeProfile } from '../types/database';

interface AuthContextType {
  user: SupabaseUser | null;
  userProfile: User | null;
  selfDecodeProfile: SelfDecodeProfile | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<User | null>(null);
  const [selfDecodeProfile, setSelfDecodeProfile] = useState<SelfDecodeProfile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchUserProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      (() => {
        setSession(session);
        setUser(session?.user ?? null);
        if (session?.user) {
          fetchUserProfile(session.user.id);
        } else {
          setUserProfile(null);
          setLoading(false);
        }
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserProfile = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) throw error;
      if (!data) {
        // When email confirmation is enabled, signUp may not create a session immediately.
        // In that case, we defer creating the `users` row until the user is authenticated.
        const { data: authUserData, error: authUserError } = await supabase.auth.getUser();
        if (authUserError) throw authUserError;

        const authUser = authUserData.user;
        const metadataFullName = (authUser.user_metadata as any)?.full_name;
        const email = authUser.email ?? '';

        const fullNameToUse =
          typeof metadataFullName === 'string' && metadataFullName.trim()
            ? metadataFullName.trim()
            : email
              ? email.split('@')[0]
              : 'User';

        const { data: inserted, error: insertError } = await supabase
          .from('users')
          .insert({
            id: userId,
            email,
            full_name: fullNameToUse,
          })
          .select('*')
          .maybeSingle();

        if (insertError) throw insertError;
        setUserProfile(inserted);
      } else {
        setUserProfile(data);
      }

      const { data: profileData, error: profileError } = await supabase
        .from('selfdecode_profiles')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (profileError && profileError.code !== 'PGRST116') {
        console.error('Error fetching SelfDecode profile:', profileError);
      }
      setSelfDecodeProfile(profileData);
    } catch (error) {
      console.error('Error fetching user profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchUserProfile(user.id);
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;

    await supabase
      .from('users')
      .update({ last_login: new Date().toISOString() })
      .eq('email', email);
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      // Store name so we can populate the `users` row once the user is authenticated
      // (after email confirmation, if enabled).
      options: { data: { full_name: fullName } },
    });

    if (error) throw error;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        selfDecodeProfile,
        session,
        loading,
        signIn,
        signUp,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
