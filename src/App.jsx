import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import Login from './pages/Login';
import AdminPanel from './pages/AdminPanel';
import Settings from './pages/Settings';
import UserView from './pages/UserView';
import SellCalculator from './pages/SellCalculator';
import PurchaseCalculator from './pages/PurchaseCalculator';
import CalculatorResult from './pages/CalculatorResult';
import PrintEntries from './pages/PrintEntries';
import ProtectedRoute from './components/ProtectedRoute';
import RegisterAdmin from './pages/RegisterAdmin';
import PwaManifest from './components/PwaManifest';
import './App.css';

function App() {
  return (
    <Router>
      <AuthProvider>
        <PwaManifest />
        {/* <Navbar /> */}
        <Routes>
          <Route path="/" element={<UserView />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<RegisterAdmin />} />
          <Route path="/admin" element={
            <ProtectedRoute>
              <AdminPanel />
            </ProtectedRoute>
          } />
          <Route path="/settings" element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          } />
          <Route path="/sell-calculator" element={
            <ProtectedRoute>
              <SellCalculator />
            </ProtectedRoute>
          } />
          <Route path="/sell-calculator/result" element={
            <ProtectedRoute>
              <CalculatorResult type="sell" />
            </ProtectedRoute>
          } />
          <Route path="/purchase-calculator" element={
            <ProtectedRoute>
              <PurchaseCalculator />
            </ProtectedRoute>
          } />
          <Route path="/purchase-calculator/result" element={
            <ProtectedRoute>
              <CalculatorResult type="purchase" />
            </ProtectedRoute>
          } />
          <Route path="/print-entries" element={
            <ProtectedRoute>
              <PrintEntries />
            </ProtectedRoute>
          } />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;
