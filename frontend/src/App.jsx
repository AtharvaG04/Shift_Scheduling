import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import Login from './pages/Login';
import DashboardAdmin from './pages/DashboardAdmin';
import DashboardNurse from './pages/DashboardNurse';
import Wards from './pages/Wards';
import Schedules from './pages/Schedules';
import Emergencies from './pages/Emergencies';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './components/layout/MainLayout';

const theme = createTheme({
  palette: {
    primary: { main: '#0ea5e9' },
    secondary: { main: '#64748b' },
  },
});

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <MainLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardAdmin />} />
          <Route path="nurse" element={<DashboardNurse />} />
          <Route path="wards" element={<Wards />} />
          <Route path="schedules" element={<Schedules />} />
          <Route path="emergencies" element={<Emergencies />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ThemeProvider>
  );
}
