import { Navigate } from "react-router-dom";
import AdminConsole from "./AdminConsole";
import AuthScreen from "./AuthScreen";
import ErrorBoundary from "./ErrorBoundary";
import { useHospitalFeed } from "../hooks/useHospitalFeed";
import { useSupabaseAuth } from "../hooks/useSupabaseAuth";

function SessionLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f8fbff] text-[#1d4ed8]">
      <div className="rounded-[12px] border border-[#bfdbfe] bg-white px-5 py-4 shadow-[0_10px_28px_rgba(59,130,246,0.12)]">
        Loading your admin session...
      </div>
    </div>
  );
}

export default function AdminRoute() {
  const { hospitals, lastUpdated, refreshHospitals } = useHospitalFeed();
  const auth = useSupabaseAuth();

  if (auth.loading) {
    return <SessionLoadingScreen />;
  }

  if (!auth.isConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fbff] text-rose-600">
        <div className="max-w-md rounded-[12px] border border-rose-200 bg-white px-6 py-5 shadow-[0_10px_28px_rgba(59,130,246,0.12)]">
          <h1 className="text-lg font-semibold">Configuration Error</h1>
          <p className="mt-2 text-sm text-slate-600">
            Supabase is not configured. Please check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.
          </p>
        </div>
      </div>
    );
  }

  if (!auth.session) {
    return (
      <AuthScreen
        hospitals={hospitals}
        error={auth.error}
        isConfigured={auth.isConfigured}
        loading={auth.loading}
        onSignIn={({ email, password, selectedRole }) => auth.signIn({ email, password, selectedRole })}
        onSignUp={({ email, password, selectedRole, hospital }) => auth.signUp({ email, password, selectedRole, hospital })}
      />
    );
  }

  if (auth.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return (
    <ErrorBoundary>
      <AdminConsole
        hospitals={hospitals}
        hospitalId={auth.hospitalId}
        hospitalName={auth.hospitalName}
        lastUpdated={lastUpdated}
        onRefreshHospitals={refreshHospitals}
        onSignOut={auth.signOut}
      />
    </ErrorBoundary>
  );
}
