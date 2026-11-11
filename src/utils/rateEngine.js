export const METAL_FLOW_ORDER = ['gold22', 'gold24', 'gold24coin', 'gold20', 'gold18', 'silver'];

export const DEFAULT_METALS = [
  {
    id: 'gold22',
    name: '22 कॅरेट 92% हॉलमार्क HUID',
    baseType: 'formula',
    comparePercentVsCoin: 4.45,
    manualSellEnabled: false,
    manualSellRate: null,
    manualPurchaseEnabled: false,
    manualPurchaseRate: null,
    gst: 3,
    makingCharges: 0,
    huidCharges: 0,
    visible: true,
    isDefault: true,
    baseRateManual: null,
  },
  {
    id: 'gold24',
    name: '24 कॅरेट 100% हॉलमार्क दागिने',
    baseType: 'formula',
    comparePercentVsCoin: 2.33,
    manualSellEnabled: false,
    manualSellRate: null,
    manualPurchaseEnabled: false,
    manualPurchaseRate: null,
    gst: 3,
    makingCharges: 0,
    huidCharges: 0,
    visible: true,
    isDefault: true,
    baseRateManual: null,
  },
  {
    id: 'gold24coin',
    name: '24 कॅरेट 100% हॉलमार्क कॉइन 0% मजुरी',
    baseType: 'anchor',
    comparePercentVsCoin: 0,
    manualSellEnabled: false,
    manualSellRate: null,
    manualPurchaseEnabled: false,
    manualPurchaseRate: null,
    gst: 3,
    makingCharges: 0,
    huidCharges: 0,
    visible: true,
    isDefault: true,
    baseRateManual: null,
  },
  {
    id: 'gold20',
    name: '20 कॅरेट 84% हॉलमार्क',
    baseType: 'formula',
    comparePercentVsCoin: 6.66,
    manualSellEnabled: false,
    manualSellRate: null,
    manualPurchaseEnabled: false,
    manualPurchaseRate: null,
    gst: 3,
    makingCharges: 0,
    huidCharges: 0,
    visible: true,
    isDefault: true,
    baseRateManual: null,
  },
  {
    id: 'gold18',
    name: '18 कॅरेट 75% हॉलमार्क',
    baseType: 'formula',
    comparePercentVsCoin: 8.76,
    manualSellEnabled: false,
    manualSellRate: null,
    manualPurchaseEnabled: false,
    manualPurchaseRate: null,
    gst: 3,
    makingCharges: 0,
    huidCharges: 0,
    visible: true,
    isDefault: true,
    baseRateManual: null,
  },
  {
    id: 'silver',
    name: 'चांदी (दागिने) ज्वेलरी',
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
    isDefault: true,
    baseRateManual: 95,
  },
];

export const DEFAULT_RATE_SETTINGS = {
  anchor24CoinRate: 15140,
  purchaseMode: 'fixed',
  purchaseValue: 300,
  hidePurchaseRate: false,
};

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const roundRate = (value) => Math.max(0, Math.round(toNumber(value, 0)));
const roundSigned = (value) => Math.round(toNumber(value, 0));

export const sortMetalsByFlow = (metals) => {
  const indexMap = new Map(METAL_FLOW_ORDER.map((id, idx) => [id, idx]));
  return [...metals].sort((a, b) => {
    const ai = indexMap.has(a.id) ? indexMap.get(a.id) : 999;
    const bi = indexMap.has(b.id) ? indexMap.get(b.id) : 999;
    if (ai !== bi) return ai - bi;
    return a.name.localeCompare(b.name, 'mr');
  });
};

const computeAutoSellRate = (metal, coinRate) => {
  if (metal.baseType === 'anchor') return roundRate(coinRate);

  if (metal.baseType === 'formula') {
    const percentDiff = toNumber(metal.comparePercentVsCoin, 0);
    const multiplier = 1 + percentDiff / 100;
    if (multiplier <= 0) return 0;
    return roundRate(coinRate / multiplier);
  }

  if (metal.baseType === 'manual') {
    return roundRate(toNumber(metal.baseRateManual, metal.sellRate));
  }

  return roundRate(toNumber(metal.sellRate, 0));
};

export const calculateMetals = (metals, settings) => {
  const coinRate = toNumber(settings?.anchor24CoinRate, DEFAULT_RATE_SETTINGS.anchor24CoinRate);
  const purchaseMode = settings?.purchaseMode === 'percentage' ? 'percentage' : 'fixed';
  const purchaseValue = toNumber(settings?.purchaseValue, DEFAULT_RATE_SETTINGS.purchaseValue);

  const calculated = metals.map((metal) => {
    const autoSellRate = computeAutoSellRate(metal, coinRate);
    const sellRate = metal.manualSellEnabled ? roundRate(toNumber(metal.manualSellRate, autoSellRate)) : autoSellRate;

    const autoPurchaseRate =
      purchaseMode === 'percentage'
        ? roundRate(sellRate - (sellRate * purchaseValue) / 100)
        : roundRate(sellRate - purchaseValue);

    const purchaseRate = metal.manualPurchaseEnabled
      ? roundRate(toNumber(metal.manualPurchaseRate, autoPurchaseRate))
      : autoPurchaseRate;

    const makingPercent = Math.max(0, toNumber(metal.makingCharges, 0));
    const makingAmount = roundRate((sellRate * makingPercent) / 100);
    const subtotal = roundRate(sellRate + makingAmount);
    const finalRate = roundRate(subtotal + (subtotal * toNumber(metal.gst, 0)) / 100);
    const differenceFromCoin = roundSigned(coinRate - sellRate);
    const percentVsCoin = sellRate > 0 ? Number(((differenceFromCoin / sellRate) * 100).toFixed(2)) : 0;

    return {
      ...metal,
      autoSellRate,
      sellRate,
      autoPurchaseRate,
      purchaseRate,
      makingAmount,
      finalRate,
      differenceFromCoin,
      percentVsCoin,
    };
  });

  return sortMetalsByFlow(calculated);
};

export const normalizeIncomingMetals = (incoming) => {
  if (!Array.isArray(incoming) || incoming.length === 0) return DEFAULT_METALS;

  return sortMetalsByFlow(
    incoming.map((metal, index) => ({
      id: metal.id || `metal_${index + 1}`,
      name: metal.name || `धातू ${index + 1}`,
      baseType: metal.baseType || 'manual',
      comparePercentVsCoin: toNumber(metal.comparePercentVsCoin ?? metal.deductionPercent, 0),
      manualSellEnabled: Boolean(metal.manualSellEnabled),
      manualSellRate: metal.manualSellRate ?? null,
      manualPurchaseEnabled: Boolean(metal.manualPurchaseEnabled),
      manualPurchaseRate: metal.manualPurchaseRate ?? null,
      gst: toNumber(metal.gst, 3),
      makingCharges: toNumber(metal.makingCharges, 0),
      huidCharges: toNumber(metal.huidCharges ?? metal.hallmarkCharges, 0),
      visible: metal.visible !== false,
      isDefault: metal.isDefault !== false,
      baseRateManual: metal.baseRateManual ?? null,
      sellRate: toNumber(metal.sellRate, 0),
      purchaseRate: toNumber(metal.purchaseRate, 0),
      finalRate: toNumber(metal.finalRate, 0),
    })),
  );
};

export const formatUpdateDate = (dateValue) => {
  const date = dateValue instanceof Date ? dateValue : new Date();
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear()).slice(-2);
  let hour = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const ampm = hour >= 12 ? 'pm' : 'am';
  hour = hour % 12 || 12;
  return `${day}/${month}/${year} - ${hour}:${minutes}${ampm}`;
};
