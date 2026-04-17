import { useEffect, useMemo, useState } from "react";

const ROLE_COPY = {
  user: {
    title: "User access",
    subtitle: "Find the nearest ICU bed and reserve it quickly.",
  },
  admin: {
    title: "Admin access",
    subtitle: "Update bed availability for your hospital.",
  },
};

export default function AuthScreen({ hospitals, error, isConfigured, loading, onSignIn, onSignUp }) {
  const [role, setRole] = useState("user");
  const [mode, setMode] = useState("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hospitalId, setHospitalId] = useState(hospitals[0]?.id ?? "");
  const [localError, setLocalError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const selectedHospital = useMemo(
    () => hospitals.find((hospital) => hospital.id === hospitalId) ?? hospitals[0] ?? null,
    [hospitalId, hospitals]
  );

  useEffect(() => {
    if (!hospitalId && hospitals[0]?.id) {
      setHospitalId(hospitals[0].id);
    }
  }, [hospitalId, hospitals]);

  const submitLabel = mode === "sign-in" ? "Sign in" : role === "admin" ? "Create admin account" : "Create user account";

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setLocalError("");

    try {
      if (mode === "sign-in") {
        await onSignIn({ email, password, selectedRole: role });
      } else {
        if (!selectedHospital && role === "admin") {
          throw new Error("Please select a hospital for admin registration.");
        }
        await onSignUp({ email, password, selectedRole: role, hospital: selectedHospital });
      }
    } catch (authError) {
      const errorMessage = authError?.message ?? "Authentication failed. Please try again.";
      setLocalError(errorMessage);
      console.error("[AuthScreen]", errorMessage, authError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-white px-4 py-8 text-slate-900">
      {/* Background gradient */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.08),_transparent_50%)]" />
      
      {/* Grid background */}
      <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(59,130,246,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(59,130,246,0.1)_1px,transparent_1px)] [background-size:60px_60px]" />

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-4rem)] max-w-7xl flex-col justify-center gap-8 lg:flex-row lg:items-center lg:gap-12">
        {/* Left content */}
        <div className="max-w-2xl space-y-6">
          <div className="inline-flex items-center rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm">
            RapidCare hospital access
          </div>
          <h1 className="text-4xl font-bold leading-tight text-slate-900 lg:text-5xl">
            Healthcare access made fast and simple.
          </h1>
          <p className="max-w-lg text-lg text-slate-600">
            Users can search, reserve, and track ICU beds in real-time. Admins can sign in to update bed availability for their hospital with Supabase-backed authentication.
          </p>

          {/* Role selector cards */}
          <div className="grid gap-4 sm:grid-cols-2">
            {Object.entries(ROLE_COPY).map(([key, copy]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRole(key)}
                aria-pressed={role === key}
                className={`rounded-lg border p-4 text-left transition-all ${
                  role === key
                    ? "border-blue-500 bg-blue-50 shadow-md"
                    : "border-blue-200 bg-white hover:border-blue-300 hover:shadow-sm"
                }`}
              >
                <div className="text-xs font-semibold uppercase tracking-wide text-blue-700">{copy.title}</div>
                <div className="mt-2 text-sm text-slate-600">{copy.subtitle}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Right form section */}
        <div className="w-full max-w-lg rounded-2xl border border-blue-200 bg-white p-8 shadow-lg">
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                {mode === "sign-in" ? "Welcome back" : "Create your account"}
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">{ROLE_COPY[role].title}</h2>
            </div>
            <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-blue-700 flex-shrink-0">
              {mode === "sign-in" ? "Sign in" : "Sign up"}
            </div>
          </div>

          {/* Mode toggle */}
          <div className="mb-6 flex rounded-lg border border-blue-200 bg-blue-50 p-1">
            <button
              type="button"
              onClick={() => setMode("sign-in")}
              aria-pressed={mode === "sign-in"}
              className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-all ${
                mode === "sign-in" 
                  ? "bg-white text-blue-700 shadow-sm" 
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setMode("sign-up")}
              aria-pressed={mode === "sign-up"}
              className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-all ${
                mode === "sign-up" 
                  ? "bg-white text-blue-700 shadow-sm" 
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Sign up
            </button>
          </div>

          {/* Form */}
          <form className="space-y-4" onSubmit={handleSubmit}>
            {/* Email input */}
            <label className="block space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Email address</span>
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                required
                aria-label="Email address"
                className="input-base"
                placeholder="name@hospital.org"
              />
            </label>

            {/* Password input */}
            <label className="block space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Password</span>
              <input
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                type="password"
                required
                aria-label="Password"
                className="input-base"
                placeholder="••••••••"
              />
            </label>

            {/* Hospital selector for admin signup */}
            {mode === "sign-up" && role === "admin" ? (
              <label className="block space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-700">Assigned hospital</span>
                <select
                  value={hospitalId}
                  onChange={(event) => setHospitalId(event.target.value)}
                  required
                  aria-label="Select your hospital"
                  className="input-base cursor-pointer"
                >
                  {hospitals.map((hospital) => (
                    <option key={hospital.id} value={hospital.id}>
                      {hospital.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            {/* Error messages */}
            {(error || localError) && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                {localError || error}
              </div>
            )}

            {/* Configuration warning */}
            {!isConfigured ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800" role="alert">
                Supabase credentials are not configured. Authentication is disabled.
              </div>
            ) : null}

            {/* Submit button */}
            <button
              type="submit"
              disabled={loading || submitting || !isConfigured}
              aria-label={submitLabel}
              className="w-full btn-base btn-primary justify-center uppercase tracking-wide font-bold disabled:opacity-60"
            >
              {submitting ? "Please wait..." : submitLabel}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}