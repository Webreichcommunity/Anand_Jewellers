import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import { RotateCcw } from 'lucide-react';
import AdminShell from '../components/AdminShell';
import WebreichBranding from '../components/WebreichBranding';
import { db } from '../firebase/config';
import { sortMetalsByFlow } from '../utils/rateEngine';

const DEFAULT_SHOP = {
  shopName: 'Rajeshwar Jewellers',
  primaryColor: '#b45309',
  secondaryColor: '#eab308',
};

const DEFAULT_FORM = {
  grossWeight: '',
  netWeight: '',
  purity: '',
  rateMode: 'live',
  selectedRateId: '',
  manualRate: '',
};

const FORM_STORAGE_KEY = 'purchase_calculator_form';

const toNum = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const decimalParts = (value) => {
  const raw = String(value ?? '0').trim();
  const normalized = raw && raw !== '.' ? raw : '0';
  const [whole = '0', fraction = ''] = normalized.replace(/[^\d.]/g, '').split('.');
  return {
    digits: BigInt(`${whole || '0'}${fraction}` || '0'),
    scale: fraction.length,
  };
};

const formatDecimalString = (digits, scale) => {
  const negative = digits < 0n;
  let text = (negative ? -digits : digits).toString();
  if (scale > 0) {
    text = text.padStart(scale + 1, '0');
    text = `${text.slice(0, -scale)}.${text.slice(-scale)}`;
  }
  text = text.replace(/^0+(?=\d)/, '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  return `${negative ? '-' : ''}${text || '0'}`;
};

const multiplyDecimalStrings = (left, right) => {
  const a = decimalParts(left);
  const b = decimalParts(right);
  return formatDecimalString(a.digits * b.digits, a.scale + b.scale);
};

const divideDecimalStringBy100 = (value) => {
  const parts = decimalParts(value);
  return formatDecimalString(parts.digits, parts.scale + 2);
};

const roundDecimalString = (value, decimalPlaces) => {
  const parts = decimalParts(value);
  if (parts.scale <= decimalPlaces) return formatDecimalString(parts.digits, parts.scale);

  const scaleDiff = parts.scale - decimalPlaces;
  const divisor = 10n ** BigInt(scaleDiff);
  const quotient = parts.digits / divisor;
  const remainder = parts.digits % divisor;
  const rounded = remainder * 2n >= divisor ? quotient + 1n : quotient;
  return formatDecimalString(rounded, decimalPlaces);
};

const formatAmount = (value) =>
  new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(toNum(value));

const readSavedForm = () => {
  if (typeof window === 'undefined') return null;
  try {
    const saved = localStorage.getItem(FORM_STORAGE_KEY);
    return saved ? { ...DEFAULT_FORM, ...JSON.parse(saved) } : null;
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

const PurchaseCalculator = () => {
  const navigate = useNavigate();
  const [shop, setShop] = useState(DEFAULT_SHOP);
  const [rates, setRates] = useState([]);
  const [form, setForm] = useState(() => readSavedForm() || DEFAULT_FORM);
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
  const liveRateValue = toNum(selectedRate?.purchaseRate || selectedRate?.sellRate);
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

  const calculate = (event) => {
    event.preventDefault();
    const grossWeight = toNum(form.grossWeight);
    const netWeight = toNum(form.netWeight);
    const purity = toNum(form.purity);
    const rate = activeRate;
    const rateText = form.rateMode === 'manual' ? form.manualRate : String(rate);
    const fineWeightText = roundDecimalString(divideDecimalStringBy100(multiplyDecimalStrings(form.netWeight, form.purity)), 3);
    const amountText = roundDecimalString(multiplyDecimalStrings(fineWeightText, rateText), 0);
    const fineWeight = toNum(fineWeightText);
    const amount = toNum(amountText);

    const payload = {
      type: 'purchase',
      shop,
      grossWeight,
      netWeight,
      purity,
      rate,
      grossWeightText: form.grossWeight,
      netWeightText: form.netWeight,
      purityText: form.purity,
      rateText,
      fineWeightText,
      amountText,
      rateName: form.rateMode === 'manual' ? 'मॅन्युअल दर' : selectedRate?.name || 'लाईव्ह दर',
      fineWeight,
      amount,
      calculatedAt: new Date().toISOString(),
    };

    sessionStorage.setItem('purchase_calculator_result', JSON.stringify(payload));
    navigate('/purchase-calculator/result', { state: payload });
  };

  const resetForm = () => {
    const nextForm = {
      ...DEFAULT_FORM,
      selectedRateId: rates[0]?.id || '',
    };
    localStorage.setItem(FORM_STORAGE_KEY, JSON.stringify(nextForm));
    setForm(nextForm);
  };

  return (
    <AdminShell title={shop.shopName || 'Rajeshwar Jewellers'} subtitle="खरेदी कॅल्क्युलेटर">
      <main className="mx-auto max-w-4xl px-3 py-3 md:px-4 md:py-5">
        <section className="overflow-hidden rounded-xl border bg-white shadow-sm">
          <form onSubmit={calculate} className="space-y-3 p-3 md:p-4">
            <div className="px-3 py-3 text-white flex justify-between items-center" style={themeStyle}>

              <h2 className="text-xl font-bold">खरेदी कॅल्क्युलेटर</h2>
              <button type="submit" className="rounded-xl px-4 py-2.5 font-bold text-white shadow-sm" style={themeStyle}>
                कॅल्क्युलेट
              </button>
            </div>


            {error && <div className="rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-sm text-yellow-800">{error}</div>}

            <div className="grid gap-3 md:grid-cols-2">
              <FieldRow label="अंदाजे एकूण वजन">
                <input type="number" step="0.001" value={form.grossWeight} onChange={(e) => updateForm({ grossWeight: e.target.value })} className={controlClass} required />
              </FieldRow>
              <FieldRow label="अंदाजे नक्की वजन">
                <input type="number" step="0.001" value={form.netWeight} onChange={(e) => updateForm({ netWeight: e.target.value })} className={controlClass} required />
              </FieldRow>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <FieldRow label="शुद्धता">
                <input type="number" step="0.01" value={form.purity} onChange={(e) => updateForm({ purity: e.target.value })} className={controlClass} required placeholder="उदा. 91.6" />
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
                <select value={form.selectedRateId} onChange={(e) => updateForm({ selectedRateId: e.target.value })} className={controlClass}>
                  {rates.map((rate) => (
                    <option key={rate.id} value={rate.id}>
                      {rate.name} - {formatAmount(rate.purchaseRate || rate.sellRate)} / ग्रॅम
                    </option>
                  ))}
                </select>
              </FieldRow>
            ) : (
              <FieldRow label="मॅन्युअल भाव">
                <input type="number" step="0.01" value={form.manualRate} onChange={(e) => updateForm({ manualRate: e.target.value })} className={controlClass} required />
              </FieldRow>
            )}

          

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

export default PurchaseCalculator;
