import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import AdminShell from '../components/AdminShell';
import WebreichBranding from '../components/WebreichBranding';
import { db } from '../firebase/config';
import { sortMetalsByFlow } from '../utils/rateEngine';

const DEFAULT_SHOP = {
  shopName: 'Rajeshwar Jewellers',
  primaryColor: '#b45309',
  secondaryColor: '#eab308',
};

const getSavedGst = () => {
  if (typeof window === 'undefined') return '3';
  return localStorage.getItem('sell_calculator_gst') || '3';
};

const FORM_STORAGE_KEY = 'sell_calculator_form';

const createDefaultForm = (gst = getSavedGst()) => ({
  weight: '',
  rateMode: 'live',
  selectedRateId: '',
  manualRate: '',
  makingType: 'percentage',
  makingValue: '',
  hallmarkCharges: '',
  stoneCharges: '',
  gst,
  otherCharges: [{ id: `other_${Date.now()}`, name: 'इतर खर्च', amount: '' }],
});

const toNum = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatAmount = (value) =>
  new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(toNum(value));

const hasRateValue = (value) => value !== undefined && value !== null && value !== '';

const getRateChargesPatch = (rate) => {
  if (!rate) return {};
  const patch = {};
  if (hasRateValue(rate.makingCharges)) {
    patch.makingType = 'percentage';
    patch.makingValue = String(rate.makingCharges);
  }
  if (hasRateValue(rate.gst)) {
    patch.gst = String(rate.gst);
  }
  if (hasRateValue(rate.huidCharges ?? rate.hallmarkCharges)) {
    patch.hallmarkCharges = String(rate.huidCharges ?? rate.hallmarkCharges);
  }
  return patch;
};

const readSavedForm = () => {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem(FORM_STORAGE_KEY);
    return saved ? { ...createDefaultForm(), ...JSON.parse(saved) } : null;
  } catch {
    return null;
  }
};

const FieldRow = ({ label, children }) => (
  <label className="flex items-center gap-3">
    <span className="w-28 shrink-0 text-sm font-semibold text-gray-700 md:w-36">{label}</span>
    <div className="min-w-0 flex-1">{children}</div>
  </label>
);

const controlClass = 'w-full rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500 md:text-base';

const SellCalculator = () => {
  const navigate = useNavigate();
  const [shop, setShop] = useState(DEFAULT_SHOP);
  const [rates, setRates] = useState([]);
  const [form, setForm] = useState(() => readSavedForm() || createDefaultForm());
  const [error, setError] = useState('');

  useEffect(() => {
    const unRates = onSnapshot(
      doc(db, 'settings', 'rates'),
      (snap) => {
        if (snap.exists()) {
          const visibleRates = sortMetalsByFlow((snap.data().metals || []).filter((metal) => metal.visible !== false));
          setRates(visibleRates);
          setForm((prev) => ({
            ...prev,
            ...(!prev.selectedRateId ? getRateChargesPatch(visibleRates[0]) : {}),
            selectedRateId: prev.selectedRateId || visibleRates[0]?.id || '',
          }));
        }
        setError('');
      },
      (err) => setError(`दर लोड करताना अडचण: ${err.code || err.message}`),
    );

    const unShop = onSnapshot(doc(db, 'settings', 'shop'), (snap) => {
      if (snap.exists()) setShop((prev) => ({ ...prev, ...snap.data() }));
    });

    return () => {
      unRates();
      unShop();
    };
  }, []);

  const selectedRate = useMemo(() => rates.find((rate) => rate.id === form.selectedRateId) || rates[0], [rates, form.selectedRateId]);
  const liveRateValue = toNum(selectedRate?.sellRate || selectedRate?.finalRate);
  const activeRate = form.rateMode === 'manual' ? toNum(form.manualRate) : liveRateValue;

  const themeStyle = useMemo(
    () => ({ background: `linear-gradient(135deg, ${shop.primaryColor}, ${shop.secondaryColor})` }),
    [shop.primaryColor, shop.secondaryColor],
  );

  const updateForm = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  useEffect(() => {
    localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(form));
  }, [form]);

  const updateOtherCharge = (id, patch) => {
    updateForm({
      otherCharges: form.otherCharges.map((charge) => (charge.id === id ? { ...charge, ...patch } : charge)),
    });
  };

  const addOtherCharge = () => {
    updateForm({
      otherCharges: [...form.otherCharges, { id: `other_${Date.now()}`, name: 'इतर चार्जेस', amount: '' }],
    });
  };

  const removeOtherCharge = (id) => {
    if (form.otherCharges.length === 1) return;
    updateForm({ otherCharges: form.otherCharges.filter((charge) => charge.id !== id) });
  };

  const handleGstChange = (value) => {
    localStorage.setItem('sell_calculator_gst', value);
    updateForm({ gst: value });
  };

  const handleRateSelect = (selectedRateId) => {
    const nextRate = rates.find((rate) => rate.id === selectedRateId);
    const ratePatch = getRateChargesPatch(nextRate);
    if (ratePatch.gst !== undefined) {
      localStorage.setItem('sell_calculator_gst', ratePatch.gst);
    }
    updateForm({ selectedRateId, ...ratePatch });
  };

  const calculate = (event) => {
    event.preventDefault();
    const weight = toNum(form.weight);
    const rate = activeRate;
    const baseAmount = weight * rate;
    const makingValue = toNum(form.makingValue);
    const makingAmount =
      form.makingType === 'percentage'
        ? (baseAmount * makingValue) / 100
        : form.makingType === 'perGram'
          ? weight * makingValue
          : makingValue;
    const hallmark = toNum(form.hallmarkCharges);
    const stone = toNum(form.stoneCharges);
    const otherTotal = form.otherCharges.reduce((sum, charge) => sum + toNum(charge.amount), 0);
    const subtotal = baseAmount + makingAmount + hallmark + stone + otherTotal;
    const gstAmount = (subtotal * toNum(form.gst)) / 100;
    const total = subtotal + gstAmount;

    const payload = {
      type: 'sell',
      shop,
      weight,
      rate,
      rateName: form.rateMode === 'manual' ? 'मॅन्युअल दर' : selectedRate?.name || 'लाईव्ह दर',
      baseAmount,
      makingLabel:
        form.makingType === 'percentage'
          ? `मजुरी (${toNum(form.makingValue)}%)`
          : form.makingType === 'perGram'
            ? `मजुरी (${formatAmount(form.makingValue)} / ग्रॅम)`
            : 'मजुरी (FIX)',
      makingAmount,
      hallmark,
      stone,
      otherCharges: form.otherCharges.filter((charge) => toNum(charge.amount) > 0 || charge.name.trim()),
      otherTotal,
      subtotal,
      gstPercent: toNum(form.gst),
      gstAmount,
      total,
      calculatedAt: new Date().toISOString(),
    };

    sessionStorage.setItem('sell_calculator_result', JSON.stringify(payload));
    navigate('/sell-calculator/result', { state: payload });
  };

  const resetForm = () => {
    const nextForm = createDefaultForm(form.gst);
    localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(nextForm));
    setForm(nextForm);
  };

  return (
    <AdminShell title={shop.shopName || 'Rajeshwar Jewellers'} subtitle="विक्री कॅल्क्युलेटर">
      <main className="mx-auto max-w-4xl px-3 py-2 md:px-4 md:py-5">
        <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <form onSubmit={calculate} className="space-y-3 p-3 md:p-4">
            <div className="flex items-center justify-between px-3 py-3 text-white" style={themeStyle}>
              <h2 className="text-xl font-bold">विक्री कॅल्क्युलेटर</h2>
              {/* <p className="mt-0.5 text-sm text-white/85">ग्राहकासाठी अंतिम बिलाचा स्वच्छ ब्रेकडाउन तयार करा.</p> */}
              <button type="submit" className="rounded-xl px-4 py-2.5 font-bold text-white shadow-sm" style={themeStyle}>
                कॅल्क्युलेट
              </button>
            </div>


            {error && <div className="rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-sm text-yellow-800">{error}</div>}

            <div className="grid gap-3 md:grid-cols-2">
              <FieldRow label="वजन">
                <input type="number" step="0.001" value={form.weight} onChange={(e) => updateForm({ weight: e.target.value })} className={controlClass} required />
              </FieldRow>

              <FieldRow label="भाव">
                <select value={form.rateMode} onChange={(e) => updateForm({ rateMode: e.target.value })} className={controlClass}>
                  <option value="live">रेट बोर्ड मधून भाव</option>
                  <option value="manual">मॅन्युअल भाव</option>
                </select>
              </FieldRow>
            </div>

            {form.rateMode === 'live' ? (
              <FieldRow label="मेटल">
                <select value={form.selectedRateId} onChange={(e) => handleRateSelect(e.target.value)} className={controlClass}>
                  {rates.map((rate) => (
                    <option key={rate.id} value={rate.id}>
                      {rate.name} - {formatAmount(rate.sellRate || rate.finalRate)} / ग्रॅम
                    </option>
                  ))}
                </select>
              </FieldRow>
            ) : (
              <FieldRow label="मॅन्युअल भाव">
                <input type="number" step="0.01" value={form.manualRate} onChange={(e) => updateForm({ manualRate: e.target.value })} className={controlClass} required />
              </FieldRow>
            )}

            <div className="grid gap-3 md:grid-cols-2">
              <FieldRow label="मजुरी प्रकार">
                <select value={form.makingType} onChange={(e) => updateForm({ makingType: e.target.value })} className={controlClass}>
                  <option value="percentage">टक्केवारीने (%)</option>
                  <option value="fixed">फिक्स रक्कम</option>
                  <option value="perGram">प्रति ग्रॅम</option>
                </select>
              </FieldRow>
              <FieldRow label="मजुरी">
                <input type="number" step="0.01" value={form.makingValue} onChange={(e) => updateForm({ makingValue: e.target.value })} className={controlClass} />
              </FieldRow>
            </div>

            <div className="grid gap-3 md:grid-cols-3">
              <FieldRow label="हॉलमार्क चार्जेस (HUID)">
                <input type="number" step="0.01" value={form.hallmarkCharges} onChange={(e) => updateForm({ hallmarkCharges: e.target.value })} className={controlClass} />
              </FieldRow>
              <FieldRow label="स्टोन">
                <input type="number" step="0.01" value={form.stoneCharges} onChange={(e) => updateForm({ stoneCharges: e.target.value })} className={controlClass} />
              </FieldRow>
              <FieldRow label="GST">
                <input type="number" step="0.01" value={form.gst} onChange={(e) => handleGstChange(e.target.value)} className={controlClass} />
              </FieldRow>
            </div>

            <div className="space-y-2 rounded-xl border bg-gray-50 p-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-bold text-gray-800">इतर चार्जेस</h3>
                <button type="button" onClick={addOtherCharge} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-bold text-white hover:bg-emerald-700">
                  <Plus className="h-4 w-4" />
                  जोडा
                </button>
              </div>
              {form.otherCharges.map((charge) => (
                <div key={charge.id} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                  <input value={charge.name} onChange={(e) => updateOtherCharge(charge.id, { name: e.target.value })} className="min-w-0 rounded-lg border px-3 py-2 text-sm" placeholder="इतर चार्जेस" />
                  <input type="number" step="0.01" value={charge.amount} onChange={(e) => updateOtherCharge(charge.id, { amount: e.target.value })} className="min-w-0 rounded-lg border px-3 py-2 text-sm" placeholder="रक्कम" />
                  <button type="button" onClick={() => removeOtherCharge(charge.id)} className="rounded-lg border px-3 text-red-600 hover:bg-red-50" aria-label="इतर चार्ज काढा">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button type="submit" className="rounded-xl px-4 py-2.5 font-bold text-white shadow-sm" style={themeStyle}>
                कॅल्क्युलेट
              </button>
              <button type="button" onClick={resetForm} className="inline-flex items-center justify-center gap-2 rounded-xl border bg-white px-4 py-2.5 font-bold text-gray-700 hover:bg-gray-50">
                <RotateCcw className="h-4 w-4" />
                रीसेट
              </button>
            </div>
          </form>
        </section>
      </main>
      <WebreichBranding />
    </AdminShell>
  );
};

export default SellCalculator;
