import React, { useState } from 'react';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { Link, useNavigate } from 'react-router-dom';
import WebreichBranding from '../components/WebreichBranding';

const RegisterAdmin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (password !== confirmPassword) {
      setError('पासवर्ड जुळत नाही.');
      return;
    }

    if (password.length < 6) {
      setError('पासवर्ड किमान 6 अक्षरी असावा.');
      return;
    }

    setLoading(true);
    try {
      const auth = getAuth();
      await createUserWithEmailAndPassword(auth, email, password);
      setSuccess('अॅडमिन यशस्वी तयार झाला. लॉगिनकडे जात आहे...');
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') {
        setError('हा ईमेल आधीच नोंदणीकृत आहे.');
      } else {
        setError(err.message || 'नोंदणी अयशस्वी.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-slate-900 via-orange-900 to-amber-700">
      <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_18%_20%,#ffffff_0,transparent_35%),radial-gradient(circle_at_85%_12%,#fcd34d_0,transparent_42%)]" />

      <div className="relative min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          <div className="bg-white/95 backdrop-blur rounded-2xl shadow-2xl border border-white/50 overflow-hidden">
            <div className="px-6 py-5 bg-gradient-to-r from-amber-700 to-yellow-600 text-white">
              <h1 className="text-2xl font-bold">ऍडमिन दर व्यवस्थापन ~वेबरीचं</h1>
              <p className="text-sm text-amber-100 mt-1">First-time setup for secure admin access</p>
            </div>

            <form onSubmit={handleRegister} className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">अॅडमिन ईमेल</label>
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
                  placeholder="किमान 6 अक्षरे"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">पासवर्ड पुन्हा टाका</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none transition"
                  required
                  placeholder="पासवर्ड पुन्हा"
                />
              </div>

              {error && <div className="bg-red-50 border border-red-200 text-red-700 p-3 rounded-xl text-sm">{error}</div>}
              {success && <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 p-3 rounded-xl text-sm">{success}</div>}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl text-white font-semibold bg-gradient-to-r from-amber-700 to-yellow-600 hover:from-amber-800 hover:to-yellow-700 disabled:opacity-60 transition"
              >
                {loading ? 'तयार होत आहे...' : 'अॅडमिन तयार करा'}
              </button>

              <div className="text-center text-sm text-gray-600">
                खाते आधीच आहे?{' '}
                <Link to="/login" className="font-semibold text-amber-700 hover:text-amber-800">
                  लॉगिन करा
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

export default RegisterAdmin;
