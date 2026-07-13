import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import WebreichBranding from '../components/WebreichBranding';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!authLoading && user) {
      navigate('/admin', { replace: true });
    }
  }, [authLoading, user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await login(email, password);
    if (result.success) {
      navigate('/admin');
    } else {
      setError('लॉगिन अयशस्वी. कृपया ईमेल आणि पासवर्ड तपासा.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-slate-900 via-amber-900 to-orange-700">
      <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_20%_20%,#ffffff_0,transparent_35%),radial-gradient(circle_at_80%_10%,#fde68a_0,transparent_40%)]" />

      <div className="relative min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-white/95 backdrop-blur rounded-2xl shadow-2xl border border-white/50 overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-r from-amber-700 to-yellow-600 text-white">
              <h1 className="text-2xl font-bold">ऍडमिन दर व्यवस्थापन ~वेबरीचं</h1>
              <p className="text-sm text-amber-100 mt-1">Gold Rate Management Console</p>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">ईमेल</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
                  required
                  placeholder="admin@example.com"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">पासवर्ड</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
                  required
                  placeholder="********"
                />
              </div>

              {error && <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl text-sm">{error}</div>}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-white font-semibold bg-gradient-to-r from-amber-700 to-yellow-600 hover:from-amber-800 hover:to-yellow-700 disabled:opacity-60 transition"
              >
                {loading ? 'लॉगिन होत आहे...' : 'लॉगिन करा'}
              </button>

              <div className="text-center text-sm text-gray-600">
                Admin account नाही?{' '}
                <Link to="/register" className="font-semibold text-amber-700 hover:text-amber-800">
                  Register करा
                </Link>
              </div>
            </form>
          </div>

          <WebreichBranding className="pt-3" />
        </div>
      </div>
    </div>
  );
};

export default Login;
