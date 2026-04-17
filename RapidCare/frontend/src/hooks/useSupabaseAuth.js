import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

function normalizeRole(role) {
  return role === "admin" ? "admin" : "user";
}

function getEffectiveRole(user) {
  const metadataRole = user?.user_metadata?.role;
  const hasAssignedHospital = Boolean(user?.user_metadata?.hospital_id || user?.user_metadata?.hospital_name);

  if (metadataRole === "admin" || hasAssignedHospital) {
    return "admin";
  }

  return normalizeRole(metadataRole);
}

export function useSupabaseAuth() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          setSession(data.session ?? null);
          setLoading(false);
        }
      })
      .catch((authError) => {
        if (mounted) {
          setError(authError.message || "Unable to load session.");
          setLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const user = session?.user ?? null;
  const role = getEffectiveRole(user);
  const hospitalId = user?.user_metadata?.hospital_id ?? "";
  const hospitalName = user?.user_metadata?.hospital_name ?? "";

  const signIn = async ({ email, password, selectedRole }) => {
    if (!supabase) {
      throw new Error("Supabase is not configured.");
    }

    setError("");
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });

    if (signInError) {
      throw signInError;
    }

    const signedInRole = getEffectiveRole(data?.user);
    if (selectedRole && signedInRole !== normalizeRole(selectedRole)) {
      await supabase.auth.signOut();
      throw new Error(`This account is registered as ${signedInRole}, not ${normalizeRole(selectedRole)}.`);
    }
  };

  const signUp = async ({ email, password, selectedRole, hospital }) => {
    if (!supabase) {
      throw new Error("Supabase is not configured.");
    }

    setError("");
    const metadata = {
      role: normalizeRole(selectedRole),
    };

    if (metadata.role === "admin" && hospital) {
      metadata.hospital_id = hospital.id;
      metadata.hospital_name = hospital.name;
    }

    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
      },
    });

    if (signUpError) {
      throw signUpError;
    }
  };

  const signOut = async () => {
    if (!supabase) {
      return;
    }

    setError("");
    await supabase.auth.signOut();
  };

  return useMemo(
    () => ({
      loading,
      error,
      session,
      user,
      role,
      hospitalId,
      hospitalName,
      isConfigured: Boolean(supabase),
      signIn,
      signUp,
      signOut,
      setError,
    }),
    [error, hospitalId, hospitalName, loading, role, session, user]
  );
}