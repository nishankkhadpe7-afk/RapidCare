import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";

const ROLE_OPTIONS = [
  { value: "user", label: "User", description: "Find and reserve beds" },
  { value: "admin", label: "Admin", description: "Update your hospital beds" },
];

function getErrorMessage(error, fallback) {
  return error?.message || fallback;
}

export default function Auth() {
  const [mode, setMode] = useState("login");
  const [role, setRole] = useState("user");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hospitalId, setHospitalId] = useState("");
  const [hospitals, setHospitals] = useState([]);
  const [loadingHospitals, setLoadingHospitals] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedHospital = useMemo(
    () => hospitals.find((hospital) => hospital.id === hospitalId) ?? null,
    [hospitalId, hospitals]
  );

  useEffect(() => {
    if (!supabase) {
      setError("Supabase is not configured in this workspace.");
      return;
    }

    let mounted = true;

    const fetchHospitals = async () => {
      setLoadingHospitals(true);
      try {
        const { data, error: fetchError } = await supabase
          .from("hospitals")
          .select("id, name, hospital_name")
          .order("name", { ascending: true });

        if (fetchError) {
          throw fetchError;
        }

        if (!mounted) {
          return;
        }

        const normalizedHospitals = (data ?? []).map((hospital) => ({
          id: String(hospital.id),
          name: hospital.name || hospital.hospital_name || `Hospital ${hospital.id}`,
        }));

        setHospitals(normalizedHospitals);
        setHospitalId((current) => current || normalizedHospitals[0]?.id || "");
      } catch (fetchError) {
        if (mounted) {
          setError(getErrorMessage(fetchError, "Failed to load hospitals."));
        }
      } finally {
        if (mounted) {
          setLoadingHospitals(false);
        }
      }
    };

    fetchHospitals();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (role === "admin" && !hospitalId && hospitals.length > 0) {
      setHospitalId(hospitals[0].id);
    }
  }, [hospitalId, hospitals, role]);

  const redirectByRole = async () => {
    if (!supabase) {
      throw new Error("Supabase is not configured in this workspace.");
    }

    const { data, error: userError } = await supabase.auth.getUser();

    if (userError) {
      throw userError;
    }

    const hasAssignedHospital = Boolean(data?.user?.user_metadata?.hospital_id || data?.user?.user_metadata?.hospital_name);
    const userRole = data?.user?.user_metadata?.role === "admin" || hasAssignedHospital ? "admin" : "user";
    window.location.assign(userRole === "admin" ? "/admin" : "/dashboard");
  };

  const handleLogin = async (event) => {
    event.preventDefault();
    if (!supabase) {
      setError("Supabase is not configured in this workspace.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        throw signInError;
      }

      await redirectByRole();
    } catch (loginError) {
      setError(getErrorMessage(loginError, "Login failed."));
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (event) => {
    event.preventDefault();
    if (!supabase) {
      setError("Supabase is not configured in this workspace.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const signupMetadata =
        role === "admin"
          ? {
              role: "admin",
              hospital_id: selectedHospital?.id,
              hospital_name: selectedHospital?.name,
            }
          : { role: "user" };

      const { error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: signupMetadata,
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      setSuccess(
        role === "admin"
          ? "Admin account created. Check your email if confirmation is enabled."
          : "Account created. Check your email if confirmation is enabled."
      );
    } catch (signupError) {
      setError(getErrorMessage(signupError, "Signup failed."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f8fbff] px-4 py-8 text-slate-900">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.16),_transparent_42%),linear-gradient(180deg,_#ffffff_0px,_#ffffff_140px,_#f3f8ff_140px,_#f3f8ff_100%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(96,165,250,0.16)_1px,transparent_1px),linear-gradient(90deg,rgba(96,165,250,0.16)_1px,transparent_1px)] [background-size:84px_84px]" />

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl flex-col justify-center gap-6 lg:flex-row lg:items-center">
        <div className="max-w-xl space-y-5">
          <div className="inline-flex items-center rounded-[10px] border border-[#bfdbfe] bg-white px-4 py-2 text-[0.88rem] font-semibold text-[#1d4ed8] shadow-[0_10px_26px_rgba(59,130,246,0.12)]">
            RapidCare access portal
          </div>
          <h1 className="font-display text-4xl font-semibold leading-tight text-[#0f172a] lg:text-6xl">
            Login for patients and hospital admins.
          </h1>
          <p className="font-info-lg max-w-lg text-slate-600">
            Users can search, reserve, and track ICU beds. Admins can log in to update bed availability for their hospital.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setRole(option.value)}
                className={`rounded-[12px] border p-4 text-left transition ${
                  role === option.value
                    ? "border-[#3b82f6] bg-[#eff6ff] shadow-[0_10px_24px_rgba(59,130,246,0.14)]"
                    : "border-[#dbeafe] bg-white hover:border-[#93c5fd]"
                }`}
              >
                <div className="font-info text-[11px] uppercase tracking-[0.22em] text-[#3b82f6]">{option.label}</div>
                <div className="mt-2 text-sm text-slate-700">{option.description}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="w-full max-w-xl rounded-[16px] border border-[#bfdbfe] bg-white p-6 shadow-[0_18px_50px_rgba(59,130,246,0.14)] lg:p-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-info text-[11px] uppercase tracking-[0.24em] text-[#3b82f6]">
                {mode === "login" ? "Welcome back" : "Create account"}
              </p>
              <h2 className="font-display mt-2 text-3xl font-semibold text-[#0f172a]">
                {role === "admin" ? "Admin access" : "User access"}
              </h2>
            </div>
            <div className="rounded-[10px] border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2 text-[0.85rem] text-[#1e40af]">
              {mode === "login" ? "Sign in" : "Sign up"}
            </div>
          </div>

          <div className="mt-5 flex rounded-[12px] border border-[#dbeafe] bg-[#f8fbff] p-1">
            <button
              type="button"
              onClick={() => setMode("login")}
              className={`flex-1 rounded-[10px] px-4 py-3 text-sm font-semibold transition ${
                mode === "login" ? "bg-white text-[#1d4ed8] shadow-sm" : "text-slate-600"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setMode("signup")}
              className={`flex-1 rounded-[10px] px-4 py-3 text-sm font-semibold transition ${
                mode === "signup" ? "bg-white text-[#1d4ed8] shadow-sm" : "text-slate-600"
              }`}
            >
              Signup
            </button>
          </div>

          <form className="mt-5 space-y-4" onSubmit={mode === "login" ? handleLogin : handleSignup}>
            <label className="block space-y-2">
              <span className="font-info text-[11px] uppercase tracking-[0.22em] text-[#3b82f6]">Email</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                className="w-full rounded-[10px] border border-[#bfdbfe] bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-[#60a5fa] focus:ring-2 focus:ring-[#bfdbfe]"
                placeholder="name@hospital.org"
              />
            </label>

            <label className="block space-y-2">
              <span className="font-info text-[11px] uppercase tracking-[0.22em] text-[#3b82f6]">Password</span>
              <input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="w-full rounded-[10px] border border-[#bfdbfe] bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-[#60a5fa] focus:ring-2 focus:ring-[#bfdbfe]"
                placeholder="••••••••"
              />
            </label>

            {mode === "signup" && role === "admin" ? (
              <label className="block space-y-2">
                <span className="font-info text-[11px] uppercase tracking-[0.22em] text-[#3b82f6]">Hospital</span>
                <select
                  value={hospitalId}
                  onChange={(event) => setHospitalId(event.target.value)}
                  required
                  disabled={loadingHospitals}
                  className="w-full rounded-[10px] border border-[#bfdbfe] bg-white px-4 py-3 text-slate-900 outline-none transition focus:border-[#60a5fa] focus:ring-2 focus:ring-[#bfdbfe] disabled:cursor-not-allowed disabled:bg-slate-50"
                >
                  <option value="">{loadingHospitals ? "Loading hospitals..." : "Select your hospital"}</option>
                  {hospitals.map((hospital) => (
                    <option key={hospital.id} value={hospital.id}>
                      {hospital.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {error ? (
              <div className="rounded-[10px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            ) : null}

            {success ? (
              <div className="rounded-[10px] border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                {success}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={loading || loadingHospitals || (mode === "signup" && role === "admin" && !selectedHospital)}
              className="w-full rounded-[12px] border border-[#3b82f6] bg-[#3b82f6] px-4 py-3 font-info text-[0.95rem] font-semibold text-white transition hover:bg-[#2563eb] disabled:cursor-not-allowed disabled:border-slate-300 disabled:bg-slate-100 disabled:text-slate-400"
            >
              {loading ? "Please wait..." : mode === "login" ? "Login" : role === "admin" ? "Create admin account" : "Create user account"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}