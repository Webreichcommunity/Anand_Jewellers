import React, { useEffect, useMemo, useState } from 'react';
import { doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { useAuth } from '../contexts/AuthContext';
import AdminShell from '../components/AdminShell';
import {
    calculateMetals,
    DEFAULT_METALS,
    DEFAULT_RATE_SETTINGS,
    formatUpdateDate,
    normalizeIncomingMetals,
    sortMetalsByFlow,
} from '../utils/rateEngine';
import { Eye, EyeOff, Printer, Users } from 'lucide-react';
import WebreichBranding from '../components/WebreichBranding';

const DEFAULT_SHOP_SETTINGS = {
    shopName: 'आनंद ज्वेलर्स',
    tagline: 'सोने म्हणजे आनंद ज्वेलर्स',
    headerTickerText: 'आनंद ज्वेलर्स  |  सोने म्हणजे आनंद ज्वेलर्स',
    logoUrl: '',
    phone: '919876543210',
    whatsappNumber: '919876543210',
    address: 'Akola, Maharashtra',
    instagramUrl: '',
    facebookUrl: '',
    primaryColor: '#b45309',
    secondaryColor: '#eab308',
};

const Icon = ({ path, className = 'w-4 h-4' }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
        <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const ICONS = {
    print: 'M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8',
    check: 'M20 6 9 17l-5-5',
};

const toNum = (value, fallback = 0) => {
    if (value === '' || value === null || value === undefined) return fallback;
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
};

const PasswordGate = ({ onUnlock }) => {
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');

    const submitPassword = (event) => {
        event.preventDefault();
        if (password === 'mani$24') {
            setError('');
            onUnlock();
            return;
        }
        setError('पासवर्ड चुकीचा आहे. कृपया पुन्हा प्रयत्न करा.');
    };

    return (
        <div className="max-w-md mx-auto px-4 py-10">
            <div className="bg-white rounded-2xl border shadow-sm overflow-hidden">
                <div className="px-5 py-4 bg-gradient-to-r from-amber-700 to-yellow-500 text-white">
                    <h2 className="text-xl font-bold">रेट बोर्ड पासवर्ड</h2>
                    <p className="text-sm text-white/85">मुख्य admin panel उघडण्यासाठी पासवर्ड टाका.</p>
                </div>
                <form onSubmit={submitPassword} className="p-5 space-y-4">
                    <label className="block">
                        <span className="block text-sm font-medium text-gray-700 mb-1">पासवर्ड</span>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                            placeholder="admin123"
                            autoFocus
                        />
                    </label>
                    {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">{error}</div>}
                    <button type="submit" className="w-full rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-semibold py-3">
                        उघडा
                    </button>
                </form>
            </div>
        </div>
    );
};

const AdminPanel = () => {
    const { user } = useAuth();

    const [rateSettings, setRateSettings] = useState(DEFAULT_RATE_SETTINGS);
    const [coinInput, setCoinInput] = useState(String(DEFAULT_RATE_SETTINGS.anchor24CoinRate));
    const [purchaseInput, setPurchaseInput] = useState(String(DEFAULT_RATE_SETTINGS.purchaseValue));
    const [metals, setMetals] = useState(DEFAULT_METALS);
    const [shopSettings, setShopSettings] = useState(DEFAULT_SHOP_SETTINGS);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [msg, setMsg] = useState('');
    const [error, setError] = useState('');
    const [showSavedPopup, setShowSavedPopup] = useState(false);
    const [unlocked, setUnlocked] = useState(false);
    const [audienceTotal, setAudienceTotal] = useState(0);

    useEffect(() => {
        if (!unlocked) return undefined;

        const unsubs = [];

        unsubs.push(
            onSnapshot(
                doc(db, 'settings', 'rates'),
                (snap) => {
                    if (snap.exists()) {
                        const data = snap.data();
                        const next = {
                            anchor24CoinRate: toNum(data.anchor24CoinRate, DEFAULT_RATE_SETTINGS.anchor24CoinRate),
                            purchaseMode: data.purchaseMode === 'percentage' ? 'percentage' : 'fixed',
                            purchaseValue: toNum(data.purchaseValue, DEFAULT_RATE_SETTINGS.purchaseValue),
                            hidePurchaseRate: data.hidePurchaseRate === true,
                        };
                        setRateSettings(next);
                        setCoinInput(String(next.anchor24CoinRate));
                        setPurchaseInput(String(next.purchaseValue));
                        setMetals(normalizeIncomingMetals(data.metals));
                    }
                    setLoading(false);
                    setError('');
                },
                (e) => {
                    setError(`Firestore read error: ${e.code || e.message}`);
                    setLoading(false);
                },
            ),
        );

        unsubs.push(
            onSnapshot(doc(db, 'settings', 'shop'), (snap) => {
                if (snap.exists()) setShopSettings((prev) => ({ ...prev, ...snap.data() }));
            }),
        );

        unsubs.push(
            onSnapshot(doc(db, 'analytics', 'audience'), (snap) => {
                setAudienceTotal(snap.exists() ? toNum(snap.data().totalViews, 0) : 0);
            }),
        );

        return () => unsubs.forEach((u) => u());
    }, [unlocked]);

    const computedMetals = useMemo(() => sortMetalsByFlow(calculateMetals(metals, rateSettings)), [metals, rateSettings]);
    const coinRate = toNum(rateSettings.anchor24CoinRate, 0);

    const showInfo = (text) => {
        setMsg(text);
        setTimeout(() => setMsg(''), 1600);
    };

    const saveRates = async (nextRateSettings, nextMetals) => {
        if (!user) {
            setError('Please login again.');
            return;
        }
        setSaving(true);
        try {
            await setDoc(doc(db, 'settings', 'rates'), {
                anchor24CoinRate: toNum(nextRateSettings.anchor24CoinRate, 0),
                purchaseMode: nextRateSettings.purchaseMode === 'percentage' ? 'percentage' : 'fixed',
                purchaseValue: toNum(nextRateSettings.purchaseValue, 0),
                hidePurchaseRate: nextRateSettings.hidePurchaseRate === true,
                metals: sortMetalsByFlow(calculateMetals(nextMetals, nextRateSettings)),
                updatedAt: serverTimestamp(),
            });
            setError('');
            showInfo('Rates saved successfully.');
        } catch (e) {
            setError(`Firestore save error: ${e.code || e.message}`);
        } finally {
            setSaving(false);
        }
    };

    const saveShop = async () => {
        try {
            await setDoc(doc(db, 'settings', 'shop'), { ...shopSettings, updatedAt: serverTimestamp() }, { merge: true });
            setError('');
            setShowSavedPopup(true);
            setTimeout(() => setShowSavedPopup(false), 1800);
        } catch (e) {
            setError(`Shop settings save error: ${e.code || e.message}`);
        }
    };

    const updateMetal = (id, patch) => {
        const next = metals.map((m) => (m.id === id ? { ...m, ...patch } : m));
        setMetals(next);
        saveRates(rateSettings, next);
    };

    const commitCoin = () => {
        const next = { ...rateSettings, anchor24CoinRate: toNum(coinInput, rateSettings.anchor24CoinRate) };
        setRateSettings(next);
        setCoinInput(String(next.anchor24CoinRate));
        saveRates(next, metals);
    };

    const commitPurchase = () => {
        const next = { ...rateSettings, purchaseValue: toNum(purchaseInput, rateSettings.purchaseValue) };
        setRateSettings(next);
        setPurchaseInput(String(next.purchaseValue));
        saveRates(next, metals);
    };

    const handlePrint = () => {
        const today = formatUpdateDate(new Date());
        const rows = computedMetals
            .filter((m) => m.visible)
            .map(
                (m) => `
        <tr>
          <td>${m.name}</td>
          <td>${m.sellRate}</td>
          <td>${m.purchaseRate}</td>
          <td>${m.finalRate}</td>
        </tr>`,
            )
            .join('');

        const printWindow = window.open('', '_blank', 'width=900,height=700');
        if (!printWindow) return;

        printWindow.document.write(`
      <html>
        <head>
          <title>Rate Card Print</title>
          <style>
            @page { size: A4; margin: 4mm; }
            body { margin: 0; font-family: Arial, sans-serif; color: #1f2937; }
            .sheet { width: 186mm; min-height: 128mm; border: 1px solid #d1d5db; margin: 0 auto; padding: 3mm; box-sizing: border-box; }
            .top { text-align: center; margin-bottom: 8px; }
            .shop { font-size: 20px; font-weight: 700; margin-bottom: 2px; }
            .tagline { font-size: 13px; color: #4b5563; margin-bottom: 2px; }
            .datetime { font-size: 12px; color: #6b7280; }
            table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }
            th, td { border: 1px solid #d1d5db; padding: 7px; text-align: left; }
            th { background: #f9fafb; }
            .note { margin-top: 8px; padding: 8px; border: 1px solid #fde68a; background: #fffbeb; font-size: 11px; color: #78350f; text-align: center; }
            .bottombranding { margin-top: 3px; text-align: center; font-size: 10px; color: #9ca3af; text-decoration: underline; }
          </style>
        </head>
        <body>
          <div class="sheet">
            <div class="top">
              <div class="shop">${shopSettings.shopName}</div>
              <div class="tagline">${shopSettings.tagline || ''}</div>
              <div class="datetime">Date & Time: ${today}</div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>सोने व चांदी चे भाव</th>
                  <th>विक्री (नवीन)</th>
                  <th>खरेदी (मोड)</th>
                  <th>अंतिम दर (Total)</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
            </table>
            <div class="note">सूचना: वरील दर हे प्रिंट वेळी वैध आहेत आणि बाजारातील हालचालीनुसार बदलू शकतात</div>
            <div class="bottombranding">webreich.in</div>
          </div>
          <script>window.onload = () => { window.print(); window.close(); };</script>
        </body>
      </html>
    `);
        printWindow.document.close();
    };

    const addMetal = () => {
        const next = [
            ...metals,
            {
                id: `metal_${Date.now()}`,
                name: 'New Metal',
                baseType: 'manual',
                comparePercentVsCoin: 0,
                manualSellEnabled: false,
                manualSellRate: null,
                manualPurchaseEnabled: false,
                manualPurchaseRate: null,
                gst: 3,
                makingCharges: 0,
                huidCharges: 0,
                visible: true,
                isDefault: false,
                baseRateManual: 0,
            },
        ];
        setMetals(next);
        saveRates(rateSettings, next);
    };

    const removeMetal = (id) => {
        const next = metals.filter((m) => m.id !== id);
        setMetals(next);
        saveRates(rateSettings, next);
    };

    if (!unlocked) {
        return (
            <AdminShell title={shopSettings.shopName || 'Anand Jewellers'} subtitle="Admin Rate Management">
                <PasswordGate onUnlock={() => setUnlocked(true)} />
                <WebreichBranding />
            </AdminShell>
        );
    }

    if (loading) {
        return (
            <AdminShell title={shopSettings.shopName || 'Anand Jewellers'} subtitle="Admin Rate Management">
                <div className="min-h-[50vh] flex items-center justify-center">Loading...</div>
            </AdminShell>
        );
    }

    return (
        <AdminShell
            title={shopSettings.shopName || 'Anand Jewellers'}
            subtitle="Admin Rate Management"
            actions={
                <button onClick={handlePrint} title="Print" className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white inline-flex items-center gap-2">
                    <Printer className="h-5 w-5" />
                </button>
            }
        >
            {showSavedPopup && (
                <div className="fixed top-5 right-5 z-50 bg-white border border-emerald-200 shadow-lg rounded-xl px-4 py-3 flex items-center gap-2 text-emerald-700">
                    <Icon path={ICONS.check} className="w-5 h-5" />
                    <span className="font-medium">All settings saved</span>
                </div>
            )}

            <div className="max-w-7xl mx-auto px-4 py-6 space-y-5">
                {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">{error}</div>}

                <section className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-2xl border bg-white p-4 shadow-sm">
                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <p className="text-sm font-semibold text-gray-500">Audience Insight</p>
                                <p className="mt-1 text-3xl font-extrabold tabular-nums text-gray-900">{audienceTotal}</p>
                                <p className="text-xs text-gray-500">User interface opens counted once per browser session.</p>
                            </div>
                            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                                <Users className="h-6 w-6" />
                            </span>
                        </div>
                    </div>
                </section>

                <section className="bg-white rounded-2xl border p-4 md:p-6">
                    <h2 className="text-lg font-semibold mb-4">Main Settings</h2>
                    <div className="grid md:grid-cols-4 gap-4">
                        <div>
                            <label className="block text-sm font-medium mb-1">Main Rate</label>
                            <input
                                type="number"
                                value={coinInput}
                                onChange={(e) => setCoinInput(e.target.value)}
                                onBlur={commitCoin}
                                onKeyDown={(e) => e.key === 'Enter' && commitCoin()}
                                className="w-full px-3 py-2 border rounded-lg"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Purchase Cut Type</label>
                            <select
                                value={rateSettings.purchaseMode}
                                onChange={(e) => {
                                    const next = { ...rateSettings, purchaseMode: e.target.value === 'percentage' ? 'percentage' : 'fixed' };
                                    setRateSettings(next);
                                    saveRates(next, metals);
                                }}
                                className="w-full px-3 py-2 border rounded-lg"
                            >
                                <option value="fixed">Fixed Amount</option>
                                <option value="percentage">Fixed Percentage</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">Purchase Cut Value</label>
                            <input
                                type="number"
                                value={purchaseInput}
                                onChange={(e) => setPurchaseInput(e.target.value)}
                                onBlur={commitPurchase}
                                onKeyDown={(e) => e.key === 'Enter' && commitPurchase()}
                                className="w-full px-3 py-2 border rounded-lg"
                            />
                        </div>
                        <div>
                            <span className="block text-sm font-medium mb-1">User View</span>
                            <label className={`flex min-h-10 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${rateSettings.hidePurchaseRate ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-gray-300 bg-white text-gray-700'}`}>
                                <input
                                    type="checkbox"
                                    checked={rateSettings.hidePurchaseRate === true}
                                    onChange={(e) => {
                                        const next = { ...rateSettings, hidePurchaseRate: e.target.checked };
                                        setRateSettings(next);
                                        saveRates(next, metals);
                                    }}
                                    className="h-4 w-4 accent-amber-600"
                                />
                                <span className="text-sm font-semibold">मोड भाव लपवा</span>
                            </label>
                        </div>
                    </div>
                </section>

                <section className="bg-white rounded-2xl border p-4 md:p-6">
                    <div className="flex justify-between items-center mb-4">
                        <h2 className="text-lg font-semibold">Rates Table</h2>
                        <button onClick={addMetal} className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white">+ Add Metal</button>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="min-w-[1350px] w-full text-sm">
                            <thead className="bg-gray-100">
                                <tr>
                                    <th className="px-3 py-2 text-left">Metal</th>
                                    <th className="px-3 py-2 text-left">% vs Coin</th>
                                    <th className="px-3 py-2 text-left">Sell (New) / gram</th>
                                    <th className="px-3 py-2 text-left">Buy (Old) / gram</th>
                                    <th className="px-3 py-2 text-left">GST %</th>
                                    <th className="px-3 py-2 text-left">Making %</th>
                                    <th className="px-3 py-2 text-left">HUID</th>
                                    <th className="px-3 py-2 text-left">Final Rate</th>
                                    <th className="px-3 py-2 text-left">User View</th>
                                    <th className="px-3 py-2 text-left">Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {computedMetals.map((m) => (
                                    <tr key={m.id} className="border-t">
                                        <td className="px-3 py-2">
                                            <input value={m.name} onChange={(e) => updateMetal(m.id, { name: e.target.value })} className="w-52 px-2 py-1 border rounded" />
                                        </td>
                                        <td className="px-3 py-2">
                                            {m.baseType === 'formula' ? (
                                                <input
                                                    type="number"
                                                    step="0.01"
                                                    value={m.comparePercentVsCoin}
                                                    onChange={(e) => updateMetal(m.id, { comparePercentVsCoin: toNum(e.target.value, 0) })}
                                                    className="w-24 px-2 py-1 border rounded"
                                                />
                                            ) : (
                                                <span className="text-gray-500">-</span>
                                            )}
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="number"
                                                    value={m.manualSellEnabled ? m.manualSellRate ?? m.sellRate : m.sellRate}
                                                    onChange={(e) => updateMetal(m.id, { manualSellEnabled: true, manualSellRate: toNum(e.target.value, 0) })}
                                                    className="w-24 px-2 py-1 border rounded"
                                                />
                                                <button onClick={() => updateMetal(m.id, { manualSellEnabled: false, manualSellRate: null })} className="text-xs px-2 py-1 rounded bg-gray-200">Auto</button>
                                            </div>
                                        </td>
                                        <td className="px-3 py-2">
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="number"
                                                    value={m.manualPurchaseEnabled ? m.manualPurchaseRate ?? m.purchaseRate : m.purchaseRate}
                                                    onChange={(e) => updateMetal(m.id, { manualPurchaseEnabled: true, manualPurchaseRate: toNum(e.target.value, 0) })}
                                                    className="w-24 px-2 py-1 border rounded"
                                                />
                                                <button onClick={() => updateMetal(m.id, { manualPurchaseEnabled: false, manualPurchaseRate: null })} className="text-xs px-2 py-1 rounded bg-gray-200">Auto</button>
                                            </div>
                                        </td>
                                        <td className="px-3 py-2">
                                            <input type="number" value={m.gst} onChange={(e) => updateMetal(m.id, { gst: toNum(e.target.value, 0) })} className="w-20 px-2 py-1 border rounded" />
                                        </td>
                                        <td className="px-3 py-2">
                                            <input type="number" value={m.makingCharges} onChange={(e) => updateMetal(m.id, { makingCharges: toNum(e.target.value, 0) })} className="w-24 px-2 py-1 border rounded" />
                                        </td>
                                        <td className="px-3 py-2">
                                            <input type="number" value={m.huidCharges || 0} onChange={(e) => updateMetal(m.id, { huidCharges: toNum(e.target.value, 0) })} className="w-24 px-2 py-1 border rounded" />
                                        </td>
                                        <td className="px-3 py-2 font-semibold text-emerald-700">{m.finalRate}</td>
                                        <td className="px-3 py-2">
                                            <label className={`inline-flex min-w-32 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold ${m.visible ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-gray-200 bg-gray-50 text-gray-500'}`}>
                                                <input
                                                    type="checkbox"
                                                    checked={m.visible}
                                                    onChange={(e) => updateMetal(m.id, { visible: e.target.checked })}
                                                    className="h-4 w-4 accent-emerald-600"
                                                />
                                                {m.visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                                                {m.visible ? 'Public मध्ये दाखवा' : 'Public मधून लपवा'}
                                            </label>
                                        </td>
                                        <td className="px-3 py-2">
                                            {!m.isDefault && <button onClick={() => removeMetal(m.id)} className="text-red-600">Remove</button>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className="bg-white rounded-2xl border p-4 md:p-6">
                    <h2 className="text-lg font-semibold mb-4">Coin Comparison Summary</h2>
                    <div className="overflow-x-auto">
                        <table className="min-w-[700px] w-full text-sm">
                            <thead className="bg-gray-100">
                                <tr>
                                    <th className="px-3 py-2 text-left">Gold Type</th>
                                    <th className="px-3 py-2 text-left">Coin Rate</th>
                                    <th className="px-3 py-2 text-left">Metal Rate</th>
                                    <th className="px-3 py-2 text-left">Difference</th>
                                    <th className="px-3 py-2 text-left">% Difference</th>
                                </tr>
                            </thead>
                            <tbody>
                                {computedMetals
                                    .filter((m) => m.id !== 'gold24coin' && m.id !== 'silver')
                                    .map((m) => (
                                        <tr key={`sum_${m.id}`} className="border-t">
                                            <td className="px-3 py-2">{m.name}</td>
                                            <td className="px-3 py-2">{coinRate}</td>
                                            <td className="px-3 py-2">{m.sellRate}</td>
                                            <td className="px-3 py-2">{m.differenceFromCoin}</td>
                                            <td className="px-3 py-2 font-semibold text-indigo-700">+{m.percentVsCoin}%</td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className="bg-white rounded-2xl border p-4 md:p-6">
                    <h2 className="text-lg font-semibold mb-4">User View Settings</h2>
                    <div className="grid md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm mb-1">Shop Name</label>
                            <input className="w-full px-3 py-2 border rounded-lg" value={shopSettings.shopName} onChange={(e) => setShopSettings({ ...shopSettings, shopName: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">Tagline</label>
                            <input className="w-full px-3 py-2 border rounded-lg" value={shopSettings.tagline} onChange={(e) => setShopSettings({ ...shopSettings, tagline: e.target.value })} />
                        </div>
                        <div className="md:col-span-2">
                            <label className="block text-sm mb-1">Top Moving Header Text</label>
                            <textarea
                                rows="2"
                                className="w-full px-3 py-2 border rounded-lg"
                                value={shopSettings.headerTickerText || ''}
                                onChange={(e) => setShopSettings({ ...shopSettings, headerTickerText: e.target.value })}
                                placeholder="आनंद ज्वेलर्स  |  सोने म्हणजे आनंद ज्वेलर्स"
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">Logo URL</label>
                            <input className="w-full px-3 py-2 border rounded-lg" value={shopSettings.logoUrl} onChange={(e) => setShopSettings({ ...shopSettings, logoUrl: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">Phone Number</label>
                            <input className="w-full px-3 py-2 border rounded-lg" value={shopSettings.phone} onChange={(e) => setShopSettings({ ...shopSettings, phone: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">WhatsApp Number</label>
                            <input className="w-full px-3 py-2 border rounded-lg" value={shopSettings.whatsappNumber} onChange={(e) => setShopSettings({ ...shopSettings, whatsappNumber: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">Instagram Profile Link</label>
                            <input
                                className="w-full px-3 py-2 border rounded-lg"
                                value={shopSettings.instagramUrl || ''}
                                onChange={(e) => setShopSettings({ ...shopSettings, instagramUrl: e.target.value })}
                                placeholder="https://instagram.com/yourprofile"
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">Facebook Page Link</label>
                            <input
                                className="w-full px-3 py-2 border rounded-lg"
                                value={shopSettings.facebookUrl || ''}
                                onChange={(e) => setShopSettings({ ...shopSettings, facebookUrl: e.target.value })}
                                placeholder="https://facebook.com/yourpage"
                            />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">Address</label>
                            <input className="w-full px-3 py-2 border rounded-lg" value={shopSettings.address} onChange={(e) => setShopSettings({ ...shopSettings, address: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">Primary Color</label>
                            <input type="color" className="w-full h-10 border rounded" value={shopSettings.primaryColor} onChange={(e) => setShopSettings({ ...shopSettings, primaryColor: e.target.value })} />
                        </div>
                        <div>
                            <label className="block text-sm mb-1">Secondary Color</label>
                            <input type="color" className="w-full h-10 border rounded" value={shopSettings.secondaryColor} onChange={(e) => setShopSettings({ ...shopSettings, secondaryColor: e.target.value })} />
                        </div>
                    </div>
                    <div className="mt-4 flex gap-2">
                        <button onClick={saveShop} className="px-4 py-2 rounded-lg text-white flex items-center gap-2" style={{ background: `linear-gradient(135deg, ${shopSettings.primaryColor}, ${shopSettings.secondaryColor})` }}>
                            <Icon path={ICONS.save} />
                            Save Settings
                        </button>
                    </div>
                </section>

                <div className="text-sm text-gray-600">{saving ? 'Saving...' : msg}</div>
            </div>
            <WebreichBranding />
        </AdminShell>
    );
};

export default AdminPanel;
