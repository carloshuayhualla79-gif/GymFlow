import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import ProtectedRoute from "@/router/ProtectedRoute";
import AppLayout from "@/components/layout/AppLayout";
import Toaster from "@/components/ui/Toaster";
// SubscriptionPage no se carga lazy: el SubscriptionGate del layout (muro de
// pago) la importa de forma estática, así que ya está en el chunk del layout.
import SubscriptionPage from "@/pages/SubscriptionPage";

// Cada página se carga bajo demanda (code-splitting por ruta): el login arranca
// con un bundle mínimo y el resto se descarga solo al navegar a cada pantalla.
const LoginPage = lazy(() => import("@/pages/LoginPage"));
const PrivacyPage = lazy(() => import("@/pages/PrivacyPage"));
const TermsPage = lazy(() => import("@/pages/TermsPage"));
const DashboardPage = lazy(() => import("@/pages/DashboardPage"));
const ClientsPage = lazy(() => import("@/pages/ClientsPage"));
const ClientFormPage = lazy(() => import("@/pages/ClientFormPage"));
const ClientProfilePage = lazy(() => import("@/pages/ClientProfilePage"));
const MembershipsPage = lazy(() => import("@/pages/MembershipsPage"));
const ExpiringMembershipsPage = lazy(() => import("@/pages/ExpiringMembershipsPage"));
const PaymentsPage = lazy(() => import("@/pages/PaymentsPage"));
const CashReportPage = lazy(() => import("@/pages/CashReportPage"));
const AttendancePage = lazy(() => import("@/pages/AttendancePage"));
const StaffPage = lazy(() => import("@/pages/StaffPage"));
const GymsPage = lazy(() => import("@/pages/GymsPage"));
const PlatformBillingPage = lazy(() => import("@/pages/PlatformBillingPage"));

function PageFallback() {
  return (
    <div className="flex items-center justify-center min-h-[60vh] text-slate-400">
      <Loader2 size={28} className="animate-spin" />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster />
      <Suspense fallback={<PageFallback />}>
        <Routes>
          {/* Públicas */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/privacidad" element={<PrivacyPage />} />
          <Route path="/terminos" element={<TermsPage />} />

          {/* Protegidas */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/clients" element={<ClientsPage />} />
              <Route path="/clients/new" element={<ClientFormPage />} />
              <Route path="/clients/:id" element={<ClientProfilePage />} />
              <Route path="/clients/:id/edit" element={<ClientFormPage />} />
              <Route path="/memberships" element={<MembershipsPage />} />
              <Route path="/memberships/expiring" element={<ExpiringMembershipsPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/cash" element={<CashReportPage />} />
              <Route path="/attendance" element={<AttendancePage />} />
              <Route path="/staff" element={<StaffPage />} />
              <Route path="/suscripcion" element={<SubscriptionPage />} />
              <Route path="/facturacion" element={<PlatformBillingPage />} />
              <Route path="/gyms" element={<GymsPage />} />
            </Route>
          </Route>

          {/* Raíz → dashboard */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* 404 → dashboard */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
