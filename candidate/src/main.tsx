import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './app/globals.css';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import JobsPage from './pages/JobsPage';
import JobDetailsPage from './pages/JobDetailsPage';
import CompaniesPage from './pages/CompaniesPage';
import CompanyProfilePage from './pages/CompanyProfilePage';
import HotJobsPage from './pages/HotJobsPage';
import AboutPage from './pages/AboutPage';
import PlanSelectionPage from './pages/PlanSelectionPage';
import DashboardPage from './pages/DashboardPage';
import SubscriptionsPage from './pages/SubscriptionsPage';
import EmployerRegisterPage from './pages/EmployerRegisterPage';
import { getSession, getStoredUser } from './lib/api';

function CandidateProtectedRoute({ children }: { children: React.ReactNode }) {
  const session = getSession();
  const user = getStoredUser();
  if (!session?.accessToken || !user || user.role !== 'candidate') {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/employer/register" element={<EmployerRegisterPage />} />
        <Route path="/jobs" element={<JobsPage />} />
        <Route path="/jobs/:id" element={<JobDetailsPage />} />
        <Route path="/companies" element={<CompaniesPage />} />
        <Route path="/companies/:id" element={<CompanyProfilePage />} />
        <Route path="/hot-jobs" element={<HotJobsPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/plans/:audience" element={<PlanSelectionPage />} />
        <Route
          path="/dashboard"
          element={
            <CandidateProtectedRoute>
              <DashboardPage />
            </CandidateProtectedRoute>
          }
        />
        <Route path="/subscriptions" element={<SubscriptionsPage />} />
        <Route path="*" element={<LandingPage />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
