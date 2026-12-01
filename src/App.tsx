/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Layout } from "./components/Layout";
import { SplashOnboardingPage } from "./pages/SplashOnboardingPage";
import { AuthPage } from "./pages/AuthPage";
import { LandingPage } from "./pages/LandingPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ServicesHubPage } from "./pages/ServicesHubPage";
import { SearchPage } from "./pages/SearchPage";
import { SchemesPage } from "./pages/SchemesPage";
import { SchemeDetailPage } from "./pages/SchemeDetailPage";
import { EligibilityCheckerPage } from "./pages/EligibilityCheckerPage";
import { WarehousesPage } from "./pages/WarehousesPage";
import { WarehouseDetailPage } from "./pages/WarehouseDetailPage";
import { BookingFormPage } from "./pages/BookingFormPage";
import { InsurancePage } from "./pages/InsurancePage";
import { LoansPage } from "./pages/LoansPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { HelpPage } from "./pages/HelpPage";
import { ForcePasswordChangePage } from "./pages/ForcePasswordChangePage";
import { getDefaultRouteForRole } from "./utils/roles";
import { Sprout } from "lucide-react";

const AdminPage = lazy(() =>
  import("./pages/AdminPage").then((m) => ({ default: m.AdminPage }))
);
const SupportEmployeePage = lazy(() =>
  import("./pages/SupportEmployeePage").then((m) => ({
    default: m.SupportEmployeePage,
  }))
);
const PsychiatristPortalPage = lazy(() =>
  import("./pages/PsychiatristPortalPage").then((m) => ({
    default: m.PsychiatristPortalPage,
  }))
);
const WarehouseOwnerDashboardPage = lazy(() =>
  import("./pages/WarehouseOwnerDashboardPage").then((m) => ({
    default: m.WarehouseOwnerDashboardPage,
  }))
);
const CropAdvisorPage = lazy(() =>
  import("./pages/CropAdvisorPage").then((m) => ({
    default: m.CropAdvisorPage,
  }))
);
const AiChatPage = lazy(() =>
  import("./pages/AiChatPage").then((m) => ({ default: m.AiChatPage }))
);
const WellBeingPage = lazy(() =>
  import("./pages/WellBeingPage").then((m) => ({ default: m.WellBeingPage }))
);
const ProfilePage = lazy(() =>
  import("./pages/ProfilePage").then((m) => ({ default: m.ProfilePage }))
);

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-[#2D6A4F]">
      <Sprout className="w-7 h-7 animate-pulse" />
      <p className="font-display font-medium text-sm text-[#1B2A20]">
        Loading page...
      </p>
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/auth?mode=login&redirect=1" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { user, profile, authReady, isAdmin } = useAuth();

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] flex flex-col items-center justify-center gap-3 text-[#2D6A4F]">
        <Sprout className="w-8 h-8 animate-pulse" />
        <p className="font-display font-semibold text-base text-[#1B2A20]">
          Loading BhoomiBandhu...
        </p>
      </div>
    );
  }

  // Public browsing for /, /schemes, /loans, /insurance, /wellbeing, /help;
  // protected features redirect to /auth?mode=login
  if (!user) {
    return (
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/onboarding" element={<SplashOnboardingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route
          path="/schemes"
          element={
            <Layout>
              <SchemesPage />
            </Layout>
          }
        />
        <Route
          path="/schemes/:id"
          element={
            <Layout>
              <SchemeDetailPage />
            </Layout>
          }
        />
        <Route
          path="/loans"
          element={
            <Layout>
              <LoansPage />
            </Layout>
          }
        />
        <Route
          path="/insurance"
          element={
            <Layout>
              <InsurancePage />
            </Layout>
          }
        />
        <Route
          path="/wellbeing"
          element={
            <Layout>
              <Suspense fallback={<PageLoader />}>
                <WellBeingPage />
              </Suspense>
            </Layout>
          }
        />
        <Route
          path="/help"
          element={
            <Layout>
              <HelpPage />
            </Layout>
          }
        />
        {/* Protected features redirect to /auth?mode=login&redirect=1 */}
        <Route
          path="/warehouses/*"
          element={<ProtectedRoute><WarehousesPage /></ProtectedRoute>}
        />
        <Route
          path="/warehouses"
          element={<ProtectedRoute><WarehousesPage /></ProtectedRoute>}
        />
        <Route
          path="/eligibility"
          element={<ProtectedRoute><EligibilityCheckerPage /></ProtectedRoute>}
        />
        <Route
          path="/crop-advisor"
          element={<ProtectedRoute><CropAdvisorPage /></ProtectedRoute>}
        />
        <Route
          path="/chat"
          element={<ProtectedRoute><AiChatPage /></ProtectedRoute>}
        />
        <Route
          path="/dashboard"
          element={<ProtectedRoute><DashboardPage /></ProtectedRoute>}
        />
        <Route
          path="/services"
          element={<ProtectedRoute><ServicesHubPage /></ProtectedRoute>}
        />
        <Route
          path="/admin"
          element={<ProtectedRoute><AdminPage /></ProtectedRoute>}
        />
        <Route
          path="/support-desk"
          element={<ProtectedRoute><SupportEmployeePage /></ProtectedRoute>}
        />
        <Route
          path="/psychiatrist"
          element={<ProtectedRoute><PsychiatristPortalPage /></ProtectedRoute>}
        />
        <Route
          path="/profile"
          element={<ProtectedRoute><ProfilePage /></ProtectedRoute>}
        />
        <Route
          path="/notifications"
          element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>}
        />
        <Route
          path="*"
          element={<Navigate to="/auth?mode=login&redirect=1" replace />}
        />
      </Routes>
    );
  }

  if (profile?.mustChangePassword) {
    return (
      <Routes>
        <Route path="*" element={<ForcePasswordChangePage />} />
      </Routes>
    );
  }

  const defaultRoute = getDefaultRouteForRole(profile?.role, isAdmin);

  return (
    <Routes>
      {!isAdmin && <Route path="/onboarding" element={<SplashOnboardingPage />} />}
      <Route path="/auth" element={<Navigate to={defaultRoute} replace />} />
      <Route
        path="/*"
        element={
          <Layout>
            <Suspense fallback={<PageLoader />}>
            {isAdmin ? (
              <Routes>
                <Route path="/" element={<Navigate to="/admin" replace />} />
                <Route path="/dashboard" element={<Navigate to="/admin" replace />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route
                  path="/psychiatrist"
                  element={<PsychiatristPortalPage />}
                />
                <Route path="/support-desk" element={<SupportEmployeePage />} />
                <Route
                  path="/notifications"
                  element={<NotificationsPage />}
                />
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="*" element={<Navigate to="/admin" replace />} />
              </Routes>
            ) : (
              <Routes>
                <Route
                  path="/"
                  element={
                    profile?.role === "psychiatrist" ? (
                      <Navigate to="/psychiatrist" replace />
                    ) : profile?.role === "support_staff" ? (
                      <Navigate to="/support-desk" replace />
                    ) : profile?.role === "warehouse_owner" ? (
                      <WarehouseOwnerDashboardPage />
                    ) : (
                      <DashboardPage />
                    )
                  }
                />
                <Route
                  path="/dashboard"
                  element={
                    profile?.role === "warehouse_owner" ? (
                      <WarehouseOwnerDashboardPage />
                    ) : (
                      <DashboardPage />
                    )
                  }
                />
                <Route
                  path="/services"
                  element={
                    profile?.role === "warehouse_owner" ? (
                      <Navigate to="/" replace />
                    ) : (
                      <ServicesHubPage />
                    )
                  }
                />
                <Route path="/search" element={<SearchPage />} />
                <Route
                  path="/schemes"
                  element={
                    profile?.role === "warehouse_owner" ? (
                      <Navigate to="/" replace />
                    ) : (
                      <SchemesPage />
                    )
                  }
                />
                <Route
                  path="/schemes/:id"
                  element={
                    profile?.role === "warehouse_owner" ? (
                      <Navigate to="/" replace />
                    ) : (
                      <SchemeDetailPage />
                    )
                  }
                />
                <Route
                  path="/eligibility"
                  element={
                    profile?.role === "warehouse_owner" ? (
                      <Navigate to="/" replace />
                    ) : (
                      <EligibilityCheckerPage />
                    )
                  }
                />
                <Route path="/warehouses" element={<WarehousesPage />} />
                <Route
                  path="/warehouses/:id"
                  element={<WarehouseDetailPage />}
                />
                <Route
                  path="/warehouses/:id/book"
                  element={<BookingFormPage />}
                />
                <Route path="/insurance" element={<InsurancePage />} />
                <Route path="/loans" element={<LoansPage />} />
                <Route path="/crop-advisor" element={<CropAdvisorPage />} />
                <Route path="/chat" element={<AiChatPage />} />
                <Route
                  path="/wellbeing"
                  element={
                    profile?.role === "psychiatrist" ? (
                      <Navigate to="/psychiatrist" replace />
                    ) : profile?.role === "warehouse_owner" ? (
                      <Navigate to="/" replace />
                    ) : (
                      <WellBeingPage />
                    )
                  }
                />
                <Route
                  path="/psychiatrist"
                  element={
                    profile?.role === "psychiatrist" ? (
                      <PsychiatristPortalPage />
                    ) : (
                      <Navigate to={defaultRoute} replace />
                    )
                  }
                />
                <Route
                  path="/support-desk"
                  element={
                    profile?.role === "support_staff" ? (
                      <SupportEmployeePage />
                    ) : (
                      <Navigate to={defaultRoute} replace />
                    )
                  }
                />
                <Route path="/profile" element={<ProfilePage />} />
                <Route
                  path="/notifications"
                  element={<NotificationsPage />}
                />
                <Route path="/help" element={<HelpPage />} />
                <Route
                  path="/admin"
                  element={<Navigate to={defaultRoute} replace />}
                />
                <Route
                  path="*"
                  element={<Navigate to={defaultRoute} replace />}
                />
              </Routes>
            )}
            </Suspense>
          </Layout>
        }
      />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
