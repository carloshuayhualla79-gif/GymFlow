import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "@/router/ProtectedRoute";
import AppLayout from "@/components/layout/AppLayout";
import Toaster from "@/components/ui/Toaster";
import LoginPage from "@/pages/LoginPage";
import SignupPage from "@/pages/SignupPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import PrivacyPage from "@/pages/PrivacyPage";
import TermsPage from "@/pages/TermsPage";
import DashboardPage from "@/pages/DashboardPage";
import ClientsPage from "@/pages/ClientsPage";
import ClientFormPage from "@/pages/ClientFormPage";
import ClientProfilePage from "@/pages/ClientProfilePage";
import MembershipsPage from "@/pages/MembershipsPage";
import ExpiringMembershipsPage from "@/pages/ExpiringMembershipsPage";
import PaymentsPage from "@/pages/PaymentsPage";
import CashReportPage from "@/pages/CashReportPage";
import AttendancePage from "@/pages/AttendancePage";
import StaffPage from "@/pages/StaffPage";
import GymsPage from "@/pages/GymsPage";
import SubscriptionPage from "@/pages/SubscriptionPage";
import PlatformBillingPage from "@/pages/PlatformBillingPage";

export default function App() {
  return (
    <BrowserRouter>
      <Toaster />
      <Routes>
        {/* Públicas */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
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
    </BrowserRouter>
  );
}
