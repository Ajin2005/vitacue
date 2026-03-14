import { useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, AuthContext } from './context/AuthContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Sidebar from './components/Sidebar';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import PrescriptionScanner from './pages/PrescriptionScanner';
import Schedule from './pages/Schedule';
import Adherence from './pages/Adherence';
import FamilyMonitor from './pages/FamilyMonitor';
import AllergyProfile from './pages/AllergyProfile';
import Pharmacy from './pages/Pharmacy';
import LiveAlarm from './components/LiveAlarm';
import './App.css';

function PrivateRoute({ children }) {
  const { token, loading } = useContext(AuthContext);
  if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;
  return token ? children : <Navigate to="/login" />;
}

function AppLayout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar />
      <div className="main-content">
        <Navbar />
        <div className="page-wrapper">{children}</div>
      </div>
      <LiveAlarm />
    </div>
  );
}

function AppRoutes() {
  const { token, loading } = useContext(AuthContext);
  if (loading) return <div className="loading-screen"><div className="spinner"></div></div>;

  return (
    <Routes>
      <Route path="/login" element={token ? <Navigate to="/" /> : <Login />} />
      <Route path="/register" element={token ? <Navigate to="/" /> : <Register />} />
      <Route path="/" element={<PrivateRoute><AppLayout><Dashboard /></AppLayout></PrivateRoute>} />
      <Route path="/prescriptions" element={<PrivateRoute><AppLayout><PrescriptionScanner /></AppLayout></PrivateRoute>} />
      <Route path="/schedule" element={<PrivateRoute><AppLayout><Schedule /></AppLayout></PrivateRoute>} />
      <Route path="/adherence" element={<PrivateRoute><AppLayout><Adherence /></AppLayout></PrivateRoute>} />
      <Route path="/family" element={<PrivateRoute><AppLayout><FamilyMonitor /></AppLayout></PrivateRoute>} />
      <Route path="/allergies" element={<PrivateRoute><AppLayout><AllergyProfile /></AppLayout></PrivateRoute>} />
      <Route path="/pharmacy" element={<PrivateRoute><AppLayout><Pharmacy /></AppLayout></PrivateRoute>} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
        <ToastContainer position="top-right" autoClose={8000} hideProgressBar={false} theme="colored" />
      </Router>
    </AuthProvider>
  );
}
