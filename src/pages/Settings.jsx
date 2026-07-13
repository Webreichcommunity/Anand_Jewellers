import React, { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

const Settings = () => {
  const [settings, setSettings] = useState({
    shopName: 'Rajeshwar Jewellers',
    primaryColor: '#b45309',
    secondaryColor: '#eab308',
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const snapshot = await getDoc(doc(db, 'settings', 'shop'));
        if (snapshot.exists()) {
          setSettings((prev) => ({ ...prev, ...snapshot.data() }));
        }
      } catch (err) {
        setError(`सेटिंग लोड त्रुटी: ${err.code || err.message}`);
      }
    };
    loadSettings();
  }, []);

  const saveSettings = async () => {
    try {
      await setDoc(
        doc(db, 'settings', 'shop'),
        { ...settings, updatedAt: serverTimestamp() },
        { merge: true },
      );
      setSaved(true);
      setError('');
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(`सेटिंग सेव त्रुटी: ${err.code || err.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-amber-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
          <div className="px-6 py-4 bg-gradient-to-r from-amber-700 to-yellow-500">
            <h1 className="text-2xl font-bold text-white">थीम सेटिंग्ज</h1>
          </div>

          <div className="p-6 space-y-5">
            {error && (
              <div className="bg-red-50 text-red-700 border border-red-200 p-3 rounded-lg text-sm">{error}</div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">दुकान नाव</label>
              <input
                type="text"
                value={settings.shopName}
                onChange={(e) => setSettings({ ...settings, shopName: e.target.value })}
                className="w-full px-4 py-2 border rounded-lg"
              />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">मुख्य रंग</label>
                <input
                  type="color"
                  value={settings.primaryColor}
                  onChange={(e) => setSettings({ ...settings, primaryColor: e.target.value })}
                  className="w-full h-10 border rounded"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">दुय्यम रंग</label>
                <input
                  type="color"
                  value={settings.secondaryColor}
                  onChange={(e) => setSettings({ ...settings, secondaryColor: e.target.value })}
                  className="w-full h-10 border rounded"
                />
              </div>
            </div>

            <button
              onClick={saveSettings}
              className="w-full text-white py-3 rounded-lg font-semibold"
              style={{ background: `linear-gradient(135deg, ${settings.primaryColor}, ${settings.secondaryColor})` }}
            >
              सेटिंग सेव करा
            </button>

            {saved && <div className="bg-green-50 text-green-700 p-3 rounded-lg text-sm">सेटिंग यशस्वी सेव झाले.</div>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
