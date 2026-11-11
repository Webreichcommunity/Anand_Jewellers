import React, { useEffect, useMemo, useState } from 'react';
import { doc, increment, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import { sortMetalsByFlow } from '../utils/rateEngine';
import WebreichBranding from '../components/WebreichBranding';
import { ChevronDown } from 'lucide-react';

const DEFAULT_SHOP = {
    shopName: 'आनंद ज्वेलर्स',
    tagline: 'सोने म्हणजे आनंद ज्वेलर्स',
    headerTickerText: 'आनंद ज्वेलर्स  |  सोने म्हणजे आनंद ज्वेलर्स',
    logoUrl: '/logo.png',
    phone: '917248926499',
    whatsappNumber: '919822566499',
    address: 'श्री शनी मंदिरा समोर, गांधी रोड अकोला.',
    instagramUrl: '',
    facebookUrl: '',
    primaryColor: '#b45309',
    secondaryColor: '#eab308',
};

const MAP_LINK = 'https://maps.app.goo.gl/bCCGQtNBdJHdPqkn8';
const Icon = ({ path, className = 'w-4 h-4' }) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
        <path d={path} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
);

const ICONS = {
    clock: 'M12 6v6l4 2M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z',
    phone: 'M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 11.1 19 19.5 19.5 0 0 1 5 12.9 19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.8.3 1.6.6 2.3a2 2 0 0 1-.4 2.1L8 11a16 16 0 0 0 5 5l1-1.3a2 2 0 0 1 2.1-.4c.7.3 1.5.5 2.3.6a2 2 0 0 1 1.6 2z',
    map: 'M1 6l7-3 8 3 7-3v15l-7 3-8-3-7 3V6zM8 3v15M16 6v15',
    whatsapp: 'M3 21l1.6-5.2A9 9 0 1 1 12 21a9 9 0 0 1-4.8-1.4L3 21z',
    share: 'M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14',
    close: 'M18 6L6 18M6 6l12 12',
    image: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
};

const toNum = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
};

const formatInr = (value) =>
    new Intl.NumberFormat('en-IN', {
        maximumFractionDigits: 0,
    }).format(toNum(value));

const formatDecimal = (value, maximumFractionDigits = 3, minimumFractionDigits = 0) =>
    new Intl.NumberFormat('en-IN', {
        minimumFractionDigits,
        maximumFractionDigits,
    }).format(toNum(value));

const formatInputNumber = (value, decimals = 3) => {
    const n = toNum(value);
    if (!n) return '';
    return Number(n.toFixed(decimals)).toString();
};

const getSellRate = (metal) => toNum(metal?.sellRate || metal?.finalRate);
const getPurchaseRate = (metal) => toNum(metal?.purchaseRate || metal?.sellRate);

const getMakingIncludedRate = (metal) => toNum(metal?.finalRate || metal?.sellRate);

const hasGst = (metal) => toNum(metal?.gst) > 0;

const getMakingRateLabel = (metal) => (hasGst(metal) ? 'मजुरी व GST सह भाव' : 'मजुरी सह भाव');

const GST_NOT_INCLUDED_TEXT = 'GST या दरात समाविष्ट नाही.';

const getPurityFromMetal = (metal) => {
    const name = String(metal?.name || '');
    const percentMatch = name.match(/(\d+(?:\.\d+)?)\s*%/);
    if (percentMatch) return percentMatch[1];
    if (/24/.test(name)) return '100';
    if (/22/.test(name)) return '92';
    if (/20/.test(name)) return '84';
    if (/18/.test(name)) return '75';
    return '100';
};

const calculateSellBreakdown = (metal, weightValue) => {
    const weight = Math.max(0, toNum(weightValue));
    const rate = getSellRate(metal);
    const makingPercent = toNum(metal?.makingCharges);
    const gstPercent = toNum(metal?.gst);
    const baseAmount = weight * rate;
    const makingAmount = (baseAmount * makingPercent) / 100;
    const subtotal = baseAmount + makingAmount;
    const gstAmount = (subtotal * gstPercent) / 100;
    const total = subtotal + gstAmount;

    return { weight, rate, baseAmount, makingPercent, makingAmount, gstPercent, gstAmount, subtotal, total };
};

const calculateWeightFromAmount = (metal, amountValue) => {
    const amount = Math.max(0, toNum(amountValue));
    const rate = getSellRate(metal);
    const makingPercent = toNum(metal?.makingCharges);
    const gstFactor = 1 + toNum(metal?.gst) / 100;
    const perGramBeforeGst = rate * (1 + makingPercent / 100);
    if (!amount || !rate || !perGramBeforeGst || !gstFactor) return 0;
    return amount / gstFactor / perGramBeforeGst;
};

const CalculatorRow = ({ label, value, strong, divider }) => (
    <div className={`flex items-center justify-between gap-3 py-2 ${divider ? 'mt-2 border-t-2 border-gray-900 pt-3' : 'border-b border-gray-100'} ${strong ? 'font-bold text-gray-950' : ''}`}>
        <span className="text-sm md:text-lg text-gray-600">{label}</span>
        <span className={`text-right tabular-nums ${strong ? 'text-base md:text-xl' : 'text-sm md:text-lg'}`}>{value}</span>
    </div>
);

const WrappedRateSelect = ({ label, metals, selectedId, onSelect, getRate, open, onToggle, rateClassName = 'text-emerald-700' }) => {
    const selectedMetal = metals.find((metal) => metal.id === selectedId) || metals[0];

    return (
        <div className="relative">
            {label && <span className="mb-1 block text-sm font-bold text-gray-700 md:text-lg">{label}</span>}
            <button
                type="button"
                onClick={onToggle}
                className="flex w-full items-center justify-between gap-3 rounded-lg border bg-white px-3 py-2.5 text-left outline-none focus:ring-2 focus:ring-amber-400"
            >
                <span className="min-w-0">
                    <span className="block whitespace-normal break-words text-sm font-bold leading-snug text-gray-900 md:text-base">
                        {selectedMetal?.name || 'धातूचा प्रकार निवडा'}
                    </span>
                    <span className={`mt-1 block text-xs font-bold tabular-nums md:text-sm ${rateClassName}`}>
                        {formatInr(getRate(selectedMetal))} / ग्रॅम
                    </span>
                </span>
                <ChevronDown className={`h-5 w-5 shrink-0 text-gray-500 transition ${open ? 'rotate-180' : ''}`} />
            </button>
            {open && (
                <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-xl border bg-white shadow-xl">
                    {metals.map((metal) => (
                        <button
                            key={metal.id}
                            type="button"
                            onClick={() => onSelect(metal.id)}
                            className={`w-full border-b px-3 py-2.5 text-left last:border-b-0 hover:bg-amber-50 ${metal.id === selectedMetal?.id ? 'bg-amber-50' : 'bg-white'}`}
                        >
                            <span className="block whitespace-normal break-words text-sm font-bold leading-snug text-gray-900">
                                {metal.name}
                            </span>
                            <span className={`mt-1 block text-xs font-bold tabular-nums ${rateClassName}`}>
                                {formatInr(getRate(metal))} / ग्रॅम
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};

const formatHeaderDate = (dateValue) => {
    const date = dateValue instanceof Date ? dateValue : new Date();
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = String(date.getFullYear());
    return `${day}-${month}-${year}`;
};

const formatHeaderTime = (dateValue) => {
    const date = dateValue instanceof Date ? dateValue : new Date();
    let hour = date.getHours();
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12 || 12;
    return `${String(hour).padStart(2, '0')}:${minutes} ${ampm}`;
};

const wrapCanvasText = (ctx, text, maxWidth) => {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    if (!words.length) return ['-'];

    const lines = [];
    let currentLine = words[0];

    for (let i = 1; i < words.length; i += 1) {
        const testLine = `${currentLine} ${words[i]}`;
        if (ctx.measureText(testLine).width <= maxWidth) {
            currentLine = testLine;
        } else {
            lines.push(currentLine);
            currentLine = words[i];
        }
    }
    lines.push(currentLine);
    return lines;
};

const UserView = () => {
    const [metals, setMetals] = useState([]);
    const [shop, setShop] = useState(DEFAULT_SHOP);
    const [lastUpdate, setLastUpdate] = useState(null);
    const [hidePurchaseRate, setHidePurchaseRate] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [showShareModal, setShowShareModal] = useState(false);
    const [shareError, setShareError] = useState('');
    const [showWhatsappInput, setShowWhatsappInput] = useState(false);
    const [shareWhatsappNumber, setShareWhatsappNumber] = useState('');
    const [showSellMetalMenu, setShowSellMetalMenu] = useState(false);
    const [showPurchaseMetalMenu, setShowPurchaseMetalMenu] = useState(false);
    const [activeRateIndex, setActiveRateIndex] = useState(0);
    const [sellCalc, setSellCalc] = useState({
        selectedMetalId: '',
        inputMode: 'weight',
        weight: '',
        amount: '',
    });
    const [purchaseCalc, setPurchaseCalc] = useState({
        selectedMetalId: '',
        weight: '',
        purity: '',
    });

    useEffect(() => {
        const increaseAudience = async () => {
            const key = 'audience_counted';
            if (sessionStorage.getItem(key)) return;
            sessionStorage.setItem(key, '1');
            try {
                await setDoc(doc(db, 'analytics', 'audience'), { totalViews: increment(1), lastViewedAt: serverTimestamp() }, { merge: true });
            } catch {
                // no-op
            }
        };
        increaseAudience();

        const unRate = onSnapshot(
            doc(db, 'settings', 'rates'),
            (snap) => {
                if (snap.exists()) {
                    const data = snap.data();
                    const visible = sortMetalsByFlow((data.metals || []).filter((m) => m.visible !== false));
                    setMetals(visible);
                    setHidePurchaseRate(data.hidePurchaseRate === true);
                    localStorage.setItem('rates_cache', JSON.stringify(visible));
                    localStorage.setItem('hide_purchase_rate_cache', String(data.hidePurchaseRate === true));
                    const d = data.updatedAt?.toDate ? data.updatedAt.toDate() : new Date();
                    setLastUpdate(d);
                    localStorage.setItem('rates_cache_time', d.toISOString());
                }
                setError('');
                setLoading(false);
            },
            (e) => {
                const cached = localStorage.getItem('rates_cache');
                if (cached) setMetals(JSON.parse(cached));
                setHidePurchaseRate(localStorage.getItem('hide_purchase_rate_cache') === 'true');
                const t = localStorage.getItem('rates_cache_time');
                if (t) setLastUpdate(new Date(t));
                setError(`दर वाचताना अडचण: ${e.code || e.message}`);
                setLoading(false);
            },
        );

        const unShop = onSnapshot(doc(db, 'settings', 'shop'), (snap) => {
            if (snap.exists()) {
                const data = { ...DEFAULT_SHOP, ...snap.data() };
                setShop(data);
                localStorage.setItem('shop_cache', JSON.stringify(data));
            } else {
                const cached = localStorage.getItem('shop_cache');
                if (cached) setShop(JSON.parse(cached));
            }
        });

        return () => {
            unRate();
            unShop();
        };
    }, []);

    useEffect(() => {
        if (!metals.length) return;
        setSellCalc((prev) => {
            if (metals.some((m) => m.id === prev.selectedMetalId)) return prev;
            const firstMetal = metals[0];
            return {
                ...prev,
                selectedMetalId: firstMetal?.id || '',
            };
        });
        setPurchaseCalc((prev) => {
            if (metals.some((m) => m.id === prev.selectedMetalId)) return prev;
            const firstMetal = metals[0];
            return {
                ...prev,
                selectedMetalId: firstMetal?.id || '',
                purity: prev.purity || getPurityFromMetal(firstMetal),
            };
        });
    }, [metals]);

    useEffect(() => {
        if (metals.length <= 1) {
            setActiveRateIndex(0);
            return undefined;
        }

        const intervalId = window.setInterval(() => {
            setActiveRateIndex((current) => (current + 1) % metals.length);
        }, 2000);

        return () => window.clearInterval(intervalId);
    }, [metals.length]);

    const waLink = useMemo(() => {
        const number = (shop.whatsappNumber || '').replace(/\D/g, '');
        const msg = encodeURIComponent('नमस्कार, मला आजचे सोने-चांदी दर पाठवा.');
        return number ? `https://wa.me/${number}?text=${msg}` : '#';
    }, [shop.whatsappNumber]);

    const whatsappShareText = useMemo(() => {
        const shareDate = new Date();
        const rateBoardLink = typeof window !== 'undefined' ? window.location.href : '';
        const lines = [
            `*${shop.shopName || 'ज्वेलर्स'}*`,
            `*तारीख:* ${formatHeaderDate(shareDate)}  *वेळ:* ${formatHeaderTime(shareDate)}`,
            `*फोन:* ${shop.phone || '-'}`,
            `*WhatsApp:* ${shop.whatsappNumber || '-'}`,
            `*पत्ता:* ${shop.address || '-'}`,
            ...(shop.instagramUrl ? [`*Instagram:* ${shop.instagramUrl}`] : []),
            ...(shop.facebookUrl ? [`*Facebook:* ${shop.facebookUrl}`] : []),
            '',
            '*दर सूची*',
        ];

        metals.forEach((m) => {
            lines.push(`•*${m.name}*`);
            lines.push(
                hidePurchaseRate
                    ? `  विक्री(नवीन) 1 ग्रॅम: ₹${formatInr(m.sellRate)}`
                    : `  विक्री(नवीन): ₹${formatInr(m.sellRate)}`,
            );
            lines.push(
                hidePurchaseRate
                    ? `  विक्री(नवीन) 10 ग्रॅम: ₹${formatInr(toNum(m.sellRate) * 10)}`
                    : `  खरेदी(मोड): ₹${formatInr(m.purchaseRate)}`,
            );
            lines.push('');
        });

        lines.push(`*रेट बोर्ड लिंक:* ${rateBoardLink}`);

        return lines.join('\n');
    }, [hidePurchaseRate, metals, shop]);

    const headerStyle = useMemo(
        () => ({
            background: `linear-gradient(120deg, ${shop.primaryColor} 0%, ${shop.secondaryColor} 100%)`,
        }),
        [shop.primaryColor, shop.secondaryColor],
    );

    const waveStyle = useMemo(
        () => ({
            backgroundImage: `
        radial-gradient(circle at 20% 20%, ${shop.primaryColor}22 0, transparent 30%),
        radial-gradient(circle at 80% 10%, ${shop.secondaryColor}22 0, transparent 35%),
        linear-gradient(180deg, ${shop.primaryColor}10, transparent 55%)`,
        }),
        [shop.primaryColor, shop.secondaryColor],
    );

    const breakdownMetals = useMemo(
        () => metals.filter((m) => getSellRate(m) > 0),
        [metals],
    );

    const selectedSellMetal = useMemo(
        () => metals.find((metal) => metal.id === sellCalc.selectedMetalId) || metals[0],
        [metals, sellCalc.selectedMetalId],
    );

    const selectedPurchaseMetal = useMemo(
        () => metals.find((metal) => metal.id === purchaseCalc.selectedMetalId) || metals[0],
        [metals, purchaseCalc.selectedMetalId],
    );

    const rateStripMetals = useMemo(() => {
        const priority = new Map([
            ['gold24', 0],
            ['gold22', 1],
        ]);
        const originalIndex = new Map(metals.map((metal, index) => [metal.id, index]));

        return [...metals].sort((a, b) => {
            const aRank = priority.has(a.id) ? priority.get(a.id) : 100 + (originalIndex.get(a.id) || 0);
            const bRank = priority.has(b.id) ? priority.get(b.id) : 100 + (originalIndex.get(b.id) || 0);
            return aRank - bRank;
        });
    }, [metals]);

    const activeMakingRateMetal = rateStripMetals[activeRateIndex % Math.max(rateStripMetals.length, 1)];

    const sellBreakdown = useMemo(() => {
        if (!selectedSellMetal) return calculateSellBreakdown(null, 0);
        const weight =
            sellCalc.inputMode === 'amount'
                ? calculateWeightFromAmount(selectedSellMetal, sellCalc.amount)
                : toNum(sellCalc.weight);
        return calculateSellBreakdown(selectedSellMetal, weight);
    }, [selectedSellMetal, sellCalc.amount, sellCalc.inputMode, sellCalc.weight]);

    const purchaseBreakdown = useMemo(() => {
        const rate = getPurchaseRate(selectedPurchaseMetal);
        const weight = toNum(purchaseCalc.weight);
        const purity = toNum(purchaseCalc.purity || getPurityFromMetal(selectedPurchaseMetal));
        const fineWeight = (weight * purity) / 100;
        const amount = fineWeight * rate;
        return { rate, weight, purity, fineWeight, amount };
    }, [purchaseCalc.purity, purchaseCalc.weight, selectedPurchaseMetal]);

    const sellWeightInputValue = sellCalc.weight;
    const sellAmountInputValue = sellCalc.amount;

    const handleSellMetalChange = (selectedMetalId) => {
        const nextMetal = metals.find((metal) => metal.id === selectedMetalId);
        const nextWeight =
            sellCalc.inputMode === 'amount'
                ? formatInputNumber(calculateWeightFromAmount(nextMetal, sellCalc.amount), 3)
                : sellCalc.weight;
        const nextAmount =
            sellCalc.inputMode === 'weight' && sellCalc.weight
                ? String(Math.round(calculateSellBreakdown(nextMetal, sellCalc.weight).total))
                : sellCalc.amount;
        setSellCalc((prev) => ({
            ...prev,
            selectedMetalId,
            weight: nextWeight,
            amount: nextAmount,
        }));
        setShowSellMetalMenu(false);
    };

    const handleSellWeightChange = (value) => {
        const amount = value ? String(Math.round(calculateSellBreakdown(selectedSellMetal, value).total)) : '';
        setSellCalc((prev) => ({ ...prev, inputMode: 'weight', weight: value, amount }));
    };

    const handleSellAmountChange = (value) => {
        const weight = value ? formatInputNumber(calculateWeightFromAmount(selectedSellMetal, value), 3) : '';
        setSellCalc((prev) => ({ ...prev, inputMode: 'amount', amount: value, weight }));
    };

    const handlePurchaseMetalChange = (selectedMetalId) => {
        const nextMetal = metals.find((metal) => metal.id === selectedMetalId);
        setPurchaseCalc((prev) => ({
            ...prev,
            selectedMetalId,
            purity: getPurityFromMetal(nextMetal),
        }));
        setShowPurchaseMetalMenu(false);
    };

    const closeShareModal = () => {
        setShowShareModal(false);
        setShareError('');
        setShowWhatsappInput(false);
        setShareWhatsappNumber('');
    };

    const handleGeneralShare = async () => {
        try {
            const payload = {
                title: `${shop.shopName} - आजचे दर`,
                text: whatsappShareText,
                url: MAP_LINK,
            };
            if (navigator.share) {
                await navigator.share(payload);
            } else if (navigator.clipboard) {
                await navigator.clipboard.writeText(`${whatsappShareText}\n${MAP_LINK}`);
                alert('मजकूर कॉपी झाला.');
            } else {
                alert('या डिव्हाइसवर शेअर सुविधा उपलब्ध नाही.');
            }
            closeShareModal();
        } catch {
            // user cancelled share
        }
    };

    const handleDirectWhatsappShare = () => {
        const number = (shareWhatsappNumber || '').replace(/\D/g, '');
        if (!number || number.length < 10) {
            setShareError('कृपया योग्य WhatsApp नंबर टाका.');
            return;
        }
        const url = `https://wa.me/${number}?text=${encodeURIComponent(whatsappShareText)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
        closeShareModal();
    };

    const loadImage = (src) =>
        new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = src;
        });

    const handleDownloadImage = async () => {
        try {
            // Load Eczar font
            await document.fonts.load('400 30px Eczar').catch(() => { });

            const downloadDate = new Date();
            const width = 1080;
            const headerHeight = 220;
            const footerHeight = 80;
            const tableHeadHeight = 65;
            const tableLeft = 40;
            const tableWidth = width - 80;
            const c1 = tableLeft + 45;
            const c2 = tableLeft + tableWidth * 0.68;
            const c3 = tableLeft + tableWidth - 45;

            const measureCanvas = document.createElement('canvas');
            const measureCtx = measureCanvas.getContext('2d');
            if (!measureCtx) throw new Error('canvas_error');

            measureCtx.font = '500 30px Eczar, serif';
            const nameMaxWidth = Math.max(200, c2 - c1 - 50);
            const rowData = metals.map((m) => {
                const nameLines = wrapCanvasText(measureCtx, m.name, nameMaxWidth);
                const nameLineHeight = 34;
                const rowHeight = Math.max(70, 16 + nameLines.length * nameLineHeight);
                return { metal: m, nameLines, rowHeight, nameLineHeight };
            });
            const totalRowsHeight = rowData.reduce((sum, row) => sum + row.rowHeight, 0) || 70;
            const height = headerHeight + tableHeadHeight + totalRowsHeight + footerHeight;

            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('canvas_error');

            // Clean white background
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);

            // Header with subtle gradient
            const grad = ctx.createLinearGradient(0, 0, width, 0);
            grad.addColorStop(0, shop.primaryColor || '#8B4513');
            grad.addColorStop(1, shop.secondaryColor || '#DAA520');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, width, headerHeight);

            // Logo area (smaller, cleaner)
            const logoSrc = '/logo.png';
            let logoLoaded = false;
            try {
                const logo = await loadImage(logoSrc);
                ctx.drawImage(logo, 35, 30, 120, 120);
                logoLoaded = true;
            } catch {
                ctx.fillStyle = '#FFFFFF';
                ctx.font = 'bold 40px Eczar, serif';
                ctx.fillText('RJ', 65, 105);
            }

            // Shop details - clean layout
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 44px Eczar, serif';
            ctx.fillText(shop.shopName || 'Rajeshwar Jewellers', logoLoaded ? 180 : 35, 75);

            ctx.font = '22px Eczar, serif';
            ctx.fillStyle = '#FFF8E7';
            const dateTimeStr = `${formatHeaderDate(downloadDate)} | ${formatHeaderTime(downloadDate)}`;
            ctx.fillText(dateTimeStr, logoLoaded ? 180 : 35, 120);

            ctx.font = '20px Eczar, serif';
            ctx.fillStyle = '#FFF0D4';
            let yOffset = 155;
            if (shop.phone) ctx.fillText(`${shop.phone}`, logoLoaded ? 180 : 35, yOffset);
            if (shop.whatsappNumber) ctx.fillText(`+91${shop.whatsappNumber}`, logoLoaded ? 400 : 255, yOffset);
            yOffset += 32;
            if (shop.address) ctx.fillText(`📍 ${shop.address}`, logoLoaded ? 180 : 35, yOffset);

            // Main content area with subtle border
            ctx.fillStyle = '#FFFFFF';
            ctx.shadowBlur = 0;
            ctx.fillRect(tableLeft, headerHeight, tableWidth, height - headerHeight - footerHeight + 10);

            // Table header
            let y = headerHeight;
            ctx.fillStyle = '#F8F9FA';
            ctx.fillRect(tableLeft, y, tableWidth, tableHeadHeight);

            // Subtle bottom border for header
            ctx.strokeStyle = '#E5E7EB';
            ctx.lineWidth = 1;
            ctx.strokeRect(tableLeft, y, tableWidth, tableHeadHeight);

            ctx.fillStyle = '#374151';
            ctx.font = '600 28px Eczar, serif';
            ctx.textAlign = 'left';
            ctx.fillText('सोने व चांदी चे भाव', c1, y + 44);
            ctx.textAlign = 'center';
            ctx.fillText(hidePurchaseRate ? 'विक्री(नवीन) 1 ग्रॅम' : 'विक्री(नवीन)', c2, y + 44);
            ctx.fillText(hidePurchaseRate ? 'विक्री(नवीन) 10 ग्रॅम' : 'खरेदी(मोड)', c3, y + 44);
            y += tableHeadHeight;

            // Table rows
            rowData.forEach((row, index) => {
                // Clean alternating rows
                if (index % 2 === 0) {
                    ctx.fillStyle = '#FFFFFF';
                } else {
                    ctx.fillStyle = '#FBFBFB';
                }
                ctx.fillRect(tableLeft, y, tableWidth, row.rowHeight);

                // Row border
                ctx.strokeStyle = '#F0F0F0';
                ctx.strokeRect(tableLeft, y, tableWidth, row.rowHeight);

                // Metal name
                ctx.fillStyle = '#1F2937';
                ctx.textAlign = 'left';
                ctx.font = '500 30px Eczar, serif';
                const textBlockHeight = row.nameLines.length * row.nameLineHeight;
                let lineY = y + (row.rowHeight - textBlockHeight) / 2 + 28;
                row.nameLines.forEach((line) => {
                    ctx.fillText(line, c1, lineY);
                    lineY += row.nameLineHeight;
                });

                // Sell rate
                ctx.textAlign = 'center';
                ctx.font = '600 32px Eczar, serif';
                ctx.fillStyle = '#059669';
                ctx.fillText(`${formatInr(row.metal.sellRate)}`, c2, y + row.rowHeight / 2 + 12);

                // Purchase rate, or the 10 gram selling rate when purchase rates are hidden.
                ctx.fillStyle = hidePurchaseRate ? '#059669' : '#D97706';
                ctx.fillText(
                    `${formatInr(hidePurchaseRate ? toNum(row.metal.sellRate) * 10 : row.metal.purchaseRate)}`,
                    c3,
                    y + row.rowHeight / 2 + 12,
                );

                y += row.rowHeight;
            });

            // Footer
            const footerY = height - footerHeight;
            ctx.fillStyle = '#F9FAFB';
            ctx.fillRect(0, footerY, width, footerHeight);

            ctx.fillStyle = '#9CA3AF';
            ctx.font = '18px Eczar, serif';
            ctx.textAlign = 'center';
            ctx.fillText('GST आणि मजुरी ही वेगळी लागणार', width / 2, footerY + 35);


            ctx.font = '16px Eczar, serif';
            ctx.fillStyle = '#B0B7C4';
            ctx.fillText('Powered by WebReich', width / 2, footerY + 60);

            // Watermark logo (subtle, centered, low opacity)
            if (logoLoaded) {
                ctx.save();
                ctx.globalAlpha = 0.08;
                ctx.translate(width / 2, height / 2);
                const watermarkSize = 300;
                ctx.drawImage(await loadImage(logoSrc), -watermarkSize / 2, -watermarkSize / 2, watermarkSize, watermarkSize);
                ctx.restore();
            } else {
                ctx.save();
                ctx.globalAlpha = 0.06;
                ctx.font = 'bold 120px Eczar, serif';
                ctx.fillStyle = '#000000';
                ctx.textAlign = 'center';
                ctx.fillText('RJ', width / 2, height / 2 + 40);
                ctx.restore();
            }

            // Download
            const link = document.createElement('a');
            link.href = canvas.toDataURL('image/png');
            link.download = `${(shop.shopName || 'rates').replace(/[^\w\u0900-\u097F]+/g, '_')}_${formatHeaderDate(lastUpdate)}.png`;
            link.click();
            closeShareModal();
        } catch (error) {
            console.error(error);
            setShareError('इमेज डाउनलोड करताना अडचण आली. पुन्हा प्रयत्न करा.');
        }
    };


    if (loading) return <div className="min-h-screen flex items-center justify-center bg-amber-50">दर लोड होत आहेत...</div>;

    return (
        <div className="min-h-screen bg-amber-50 relative overflow-hidden" style={{
            background: `linear-gradient(135deg, ${shop.primaryColor}20, ${shop.primaryColor}80)`,
            backdropFilter: 'blur(10px)',
            border: `1px solid ${shop.primaryColor}30`,
        }}>
            <div className="absolute inset-0 pointer-events-none" style={waveStyle} />

            <header className="text-white shadow-lg relative" style={headerStyle}>
                <div className="overflow-hidden border-b border-white/15 bg-black/15 py-1.5 backdrop-blur-sm md:py-2">
                    <div className="ticker-track-right-to-left inline-flex items-center gap-4 whitespace-nowrap px-4 text-sm font-semibold md:text-xl">
                        <strong className="text-white">{shop.headerTickerText || `${shop.shopName}  |  ${shop.tagline}`}</strong>
                        <span className="inline-flex items-center gap-2 rounded-full border border-green-300/40 bg-green-400/20 px-3 py-1 text-xs font-bold text-green-100 md:text-sm">
                            <span className="relative flex h-2.5 w-2.5">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-300 opacity-75"></span>
                                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-300"></span>
                            </span>
                            LIVE
                        </span>
                        <span className="text-white/95">
                            अपडेट: {formatHeaderDate(lastUpdate)} | {formatHeaderTime(lastUpdate)}
                        </span>
                    </div>
                </div>

                <div className="mx-auto px-3 py-3 md:px-4 md:py-8">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div className="flex justify-between gap-3 md:gap-4 items-end md:items-center w-full">

                            <div className="min-w-0 flex gap-2">
                                <div>
                                    <img src={shop.logoUrl} alt="लोगो" className="h-11 w-11 object-contain md:h-24 md:w-24" />
                                </div>
                                <div>
                                    <h1 className="break-words text-[1.35rem] font-bold leading-tight md:text-6xl">
                                        {shop.shopName}
                                    </h1>
                                    <p className="text-xs opacity-95 md:text-2xl">{shop.tagline}</p>
                                </div>
                            </div>

                            <div className="inline-flex w-fit max-w-full items-center gap-2 rounded-lg border border-white/20 bg-white/15 px-2.5 py-1.5 text-xs backdrop-blur-md md:gap-3 md:rounded-xl md:px-6 md:py-4 md:text-3xl">
                                <Icon path={ICONS.clock} className="h-4 w-4 shrink-0 md:h-8 md:w-8" />
                                <span className="break-words">
                                    अपडेट: {formatHeaderDate(lastUpdate)} | {formatHeaderTime(lastUpdate)}
                                </span>
                            </div>
                        </div>


                    </div>
                </div>
            </header>

            <section className="relative z-10 border-b border-amber-200 bg-white/95 shadow-sm backdrop-blur">
                <div className="mx-auto flex min-h-12 max-w-[1300px] items-center gap-2 px-3 py-2 md:min-h-16 md:gap-3 md:px-4">
                    <div className="shrink-0 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-bold text-amber-900 md:px-3 md:py-2 md:text-xl">
                        {activeMakingRateMetal ? getMakingRateLabel(activeMakingRateMetal) : 'मजुरी सह भाव'}
                    </div>
                    <div className="min-w-0 flex-1 overflow-hidden">
                        {activeMakingRateMetal ? (
                            <div key={activeMakingRateMetal.id} className="rate-rotate-item flex min-w-0 items-center justify-between gap-3">
                                <span className="truncate text-sm font-bold text-gray-900 md:text-3xl">
                                    {activeMakingRateMetal.name}
                                </span>
                                <span className="shrink-0 text-lg font-extrabold tabular-nums text-emerald-700 md:text-4xl">
                                    ₹{formatInr(getMakingIncludedRate(activeMakingRateMetal))}
                                </span>
                            </div>
                        ) : (
                            <div className="text-sm font-semibold text-gray-500 md:text-xl">दर उपलब्ध नाहीत</div>
                        )}
                    </div>
                </div>
            </section>



            {error && (
                <div className="max-w-[1300px] mx-auto px-4 pt-3 relative">
                    <div className="bg-yellow-50 border border-yellow-200 text-yellow-800 rounded-lg px-3 py-2 text-sm md:text-lg">{error}</div>
                </div>
            )}

            <main className="mx-auto px-3 md:px-4 py-4 md:py-6 relative space-y-5">
                <section className="rounded-2xl overflow-hidden border bg-white shadow-sm md:flex md:min-h-[calc(100vh-190px)]">
                    {/* <table className="w-full text-sm md:text-[2.2rem]">
                        <thead style={headerStyle} className="text-white">
                            <tr>
                                <th className="text-left px-3 md:px-8 py-2 md:py-2 md:text-[2.1rem]">सोने व चांदी चे भाव</th>
                                <th className="text-right px-3 md:px-8 py-2 md:py-6 md:text-[2.1rem]">विक्री(नवीन)</th>
                                <th className="text-right px-3 md:px-8 py-2 md:py-6 md:text-[2.1rem]">खरेदी(मोड)</th>
                            </tr>
                        </thead>
                        <tbody>
                            {metals.map((m) => (
                                <tr key={m.id} className="border-t bg-red-600 mt-0 pt-0">
                                    <td className="px-3 md:px-8 py-3 md:py-8 font-semibold md:text-[2.15rem] leading-tight">{m.name}</td>
                                    <td className="px-3 md:px-8 py-3 md:py-2 text-right font-bold text-emerald-700 tabular-nums">
                                        <span className="inline-flex items-center justify-end gap-0 md:gap-1 w-full md:text-[2.9rem] leading-none">
                                            <IndianRupee className="w-4 h-4 md:w-10 md:h-2 shrink-0" />
                                            <span>{formatInr(m.sellRate)}</span>
                                        </span>
                                    </td>
                                    <td className="px-3 md:px-8 py-3 md:py-2 text-right font-bold text-amber-700 tabular-nums">
                                        <span className="inline-flex items-center justify-end gap-1 md:gap-2 w-full md:text-[2.9rem] leading-none">
                                            <IndianRupee className="w-4 h-4 md:w-10 md:h-10 shrink-0" />
                                            <span>{formatInr(m.purchaseRate)}</span>
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table> */}

                    <table className="w-full text-sm md:h-full md:text-[2.2rem] border-separate" style={{ borderSpacing: 0 }}>
                        <thead style={headerStyle} className="text-white">
                            <tr>
                                <th className="text-left px-3 md:px-8 py-4 md:py-8 md:text-[2.4rem]">सोने व चांदी चे भाव</th>
                                <th className="text-right px-3 md:px-8 py-4 md:py-8 md:text-[2.4rem]">विक्री (नवीन)</th>
                                <th className="text-right px-3 md:px-8 py-4 md:py-8 md:text-[2.4rem]">
                                    {hidePurchaseRate ? 'विक्री (नवीन)/10g' : 'खरेदी (मोड)'}
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {metals.map((m) => (
                                <tr key={m.id} className="">
                                    <td className="px-3 md:px-8 py-2 md:py-3 font-semibold md:text-[2.3rem] leading-tight border-gray-400 border-t-2">{m.name}</td>
                                    <td className="px-3 md:px-8 py-2 md:py-3 text-right font-bold text-emerald-700 tabular-nums border-gray-400 border-t-2">
                                        <span className="inline-flex items-center justify-end gap-0 md:gap-1 w-full md:text-[3rem] leading-none">

                                            <span>{formatInr(m.sellRate)}</span>
                                        </span>
                                    </td>
                                    <td className={`border-gray-400 border-t-2 px-3 md:px-8 py-2 md:py-3 text-right font-bold tabular-nums ${hidePurchaseRate ? 'text-emerald-700' : 'text-amber-700'}`}>
                                        <span className="inline-flex items-center justify-end gap-0 md:gap-1 w-full md:text-[3rem] leading-none">

                                            <span>{formatInr(hidePurchaseRate ? toNum(m.sellRate) * 10 : m.purchaseRate)}</span>
                                        </span>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </section>

                <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                    <div className="px-4 py-3 text-white" style={headerStyle}>
                        <h2 className="text-lg font-bold md:text-3xl">सोने व चांदी व्हॅल्यू कॅल्कुलेटर</h2>
                    </div>
                    <div className="grid gap-3 p-3 md:p-4 lg:grid-cols-[1.1fr_0.9fr]">
                        <div className="space-y-3">
                            <WrappedRateSelect
                                // label="काय खरेदी करायचे आहे?"
                                metals={metals}
                                selectedId={sellCalc.selectedMetalId}
                                onSelect={handleSellMetalChange}
                                getRate={getSellRate}
                                open={showSellMetalMenu}
                                onToggle={() => setShowSellMetalMenu((prev) => !prev)}
                            />

                            <div className="grid grid-cols-2 gap-2 md:gap-3">
                                <label className="min-w-0">
                                    <span className="mb-1 block text-center text-xs font-bold text-gray-600 md:text-base">वजना मध्ये खरेदी</span>
                                    <input
                                        type="number"
                                        step="0.001"
                                        value={sellWeightInputValue}
                                        onChange={(e) => handleSellWeightChange(e.target.value)}
                                        className="w-full rounded-lg border bg-white px-3 py-2.5 text-sm font-bold tabular-nums outline-none focus:ring-2 focus:ring-amber-400 md:text-lg"
                                        placeholder="example: 1"
                                    />
                                </label>
                                <label className="min-w-0">
                                    <span className="mb-1 block text-center text-xs font-bold text-gray-600 md:text-base">रुपया मध्ये खरेदी</span>
                                    <input
                                        type="number"
                                        step="1"
                                        value={sellAmountInputValue}
                                        onChange={(e) => handleSellAmountChange(e.target.value)}
                                        className="w-full rounded-lg border bg-white px-3 py-2.5 text-sm font-bold tabular-nums outline-none focus:ring-2 focus:ring-amber-400 md:text-lg"
                                        placeholder="ex. 10,000"
                                    />
                                </label>
                            </div>
                        </div>

                        <div className="rounded-xl border bg-gradient-to-br from-white to-amber-50/50 p-3 md:p-4">
                            <div>
                                <CalculatorRow label="वजन" value={`${formatDecimal(sellBreakdown.weight, 3, 3)} ग्रॅम`} />
                                <CalculatorRow label="भाव" value={`${formatInr(sellBreakdown.rate)} / ग्रॅम`} />
                                <CalculatorRow label="रक्कम" value={formatInr(sellBreakdown.baseAmount)} />
                                <CalculatorRow label={`मजुरी ${formatDecimal(sellBreakdown.makingPercent, 2)}%`} value={formatInr(sellBreakdown.makingAmount)} />
                                {sellBreakdown.gstPercent > 0 ? (
                                    <CalculatorRow label={`GST ${formatDecimal(sellBreakdown.gstPercent, 2)}%`} value={formatInr(sellBreakdown.gstAmount)} />
                                ) : (
                                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 md:text-base">
                                        {GST_NOT_INCLUDED_TEXT}
                                    </div>
                                )}
                                <CalculatorRow label="एकूण रक्कम" value={formatInr(sellBreakdown.total)} divider strong />
                            </div>
                        </div>
                    </div>
                </section>

                <section className="rounded-2xl border bg-white shadow-sm p-4 md:p-6">
                    <h2 className="text-lg md:text-3xl font-bold text-gray-800 mb-4">मजुरी सह १ ग्रॅम चे भाव</h2>
                    {breakdownMetals.length === 0 ? (
                        <div className="rounded-xl border border-dashed p-4 text-gray-500 text-sm md:text-lg">सध्या ब्रेकडाउन उपलब्ध नाही.</div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                            {breakdownMetals.map((m) => {
                                const making = toNum(m.makingCharges);
                                const gst = toNum(m.gst);
                                const sellRate = getSellRate(m);
                                const makingAmount = Math.round((sellRate * making) / 100);
                                const subtotal = sellRate + makingAmount;
                                const gstAmount = Math.round((subtotal * gst) / 100);
                                const finalRate = subtotal + gstAmount;
                                return (
                                    <article key={`breakdown_${m.id}`} className="rounded-2xl border bg-gradient-to-br from-white to-amber-50/40 shadow-sm overflow-hidden">
                                        <div className="px-4 py-3 text-white font-semibold text-base md:text-2xl" style={{ background: `linear-gradient(120deg, ${shop.primaryColor}, ${shop.secondaryColor})` }}>
                                            {m.name}
                                        </div>
                                        <div className="p-4 space-y-3 md:space-y-4 text-sm md:text-xl">
                                            <div className="flex justify-between items-center">
                                                <span className="text-gray-600">विक्री दर नवीन</span>
                                                <span className="font-bold text-emerald-700 tabular-nums">{formatInr(sellRate)}</span>
                                            </div>
                                            <div className="flex justify-between items-center">
                                                <span className="text-gray-600">मजुरी {formatDecimal(making, 2)}%</span>
                                                <span className="font-semibold tabular-nums">{formatInr(makingAmount)}</span>
                                            </div>
                                            {gst > 0 ? (
                                                <div className="flex justify-between items-center">
                                                    <span className="text-gray-600">GST {formatDecimal(gst, 2)}%</span>
                                                    <span className="font-semibold tabular-nums">{formatInr(gstAmount)}</span>
                                                </div>
                                            ) : (
                                                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 md:text-base">
                                                    {GST_NOT_INCLUDED_TEXT}
                                                </div>
                                            )}
                                            <div className="border-t pt-3 flex justify-between items-center">
                                                <span className="text-gray-700 font-medium">{gst > 0 ? 'अंदाजे एकूण रक्कम' : 'अंदाजे रक्कम'}</span>
                                                <span className="font-bold text-indigo-700 tabular-nums">{formatInr(finalRate)}</span>
                                            </div>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>

                <section className="overflow-hidden rounded-2xl border bg-white shadow-sm">
                    <div className="px-4 py-3 text-white" style={headerStyle}>
                        <h2 className="text-lg font-bold md:text-3xl">मोड कॅल्कुलेटर</h2>
                    </div>
                    <div className="grid gap-3 p-3 md:p-4 lg:grid-cols-[1.1fr_0.9fr]">
                        <div className="space-y-3">
                            <WrappedRateSelect
                                metals={metals}
                                selectedId={purchaseCalc.selectedMetalId}
                                onSelect={handlePurchaseMetalChange}
                                getRate={getPurchaseRate}
                                open={showPurchaseMetalMenu}
                                onToggle={() => setShowPurchaseMetalMenu((prev) => !prev)}
                                rateClassName="text-amber-700"
                            />

                            <label className="block">
                                <span className="mb-1 block text-xs font-bold text-gray-600 md:text-base">वजन</span>
                                <input
                                    type="number"
                                    step="0.001"
                                    value={purchaseCalc.weight}
                                    onChange={(e) => setPurchaseCalc((prev) => ({ ...prev, weight: e.target.value }))}
                                    className="w-full rounded-lg border px-3 py-2.5 text-sm font-bold tabular-nums outline-none focus:ring-2 focus:ring-amber-400 md:text-lg"
                                    placeholder="Example 5.500 Gram"
                                />
                            </label>
                        </div>

                        <div className="rounded-xl border bg-gradient-to-br from-white to-amber-50/50 p-3 md:p-4">
                            <CalculatorRow label="अंदाजे एकूण वजन" value={`${formatDecimal(purchaseBreakdown.weight, 3, 3)} ग्रॅम`} />
                            <CalculatorRow label="अंदाजे शुद्धता प्युरिटी" value={`${formatDecimal(purchaseBreakdown.purity, 2)}%`} />
                            <CalculatorRow label="अंदाजे शुध्द वजन" value={`${formatDecimal(purchaseBreakdown.fineWeight, 3, 3)} ग्रॅम`} />
                            <CalculatorRow label="भाव" value={`${formatInr(purchaseBreakdown.rate)} / ग्रॅम`} />
                            <CalculatorRow label="अंदाजे टोटल रक्कम" value={formatInr(purchaseBreakdown.amount)} divider strong />
                        </div>
                    </div>
                </section>
            </main>

            <section className="max-w-[1300px] mx-auto px-4 pb-6 relative">
                <div className="bg-white border rounded-2xl p-4 md:p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-3 gap-3">
                        <h2 className="text-lg md:text-2xl font-semibold">संपर्क माहिती</h2>
                        <button
                            onClick={() => {
                                setShowShareModal(true);
                                setShareError('');
                            }}
                            className="px-3 py-2 md:px-4 md:py-3 rounded-lg bg-indigo-600 text-white text-xs md:text-base font-semibold inline-flex items-center gap-2 hover:bg-indigo-700"
                        >
                            <Icon path={ICONS.share} className="w-4 h-4 md:w-5 md:h-5" />
                            शेअर करा
                        </button>
                    </div>

                    <div className="grid md:grid-cols-3 gap-3 text-sm md:text-lg">
                        <div className="bg-amber-50 rounded-lg p-3">
                            <p className="text-gray-500 flex items-center gap-2"><Icon path={ICONS.phone} /> फोन</p>
                            <a href={`tel:+${shop.phone}`} className="font-semibold text-gray-800">{shop.phone}</a>
                        </div>
                        <div className="bg-green-50 rounded-lg p-3 flex items-center justify-between">
                            <div>
                                <p className="text-gray-500 flex items-center gap-2"><Icon path={ICONS.whatsapp} /> WhatsApp</p>
                                <p className="font-semibold text-gray-800">{shop.whatsappNumber}</p>
                            </div>
                            <a href={waLink} target="_blank" rel="noreferrer" className="px-3 py-2 rounded-lg bg-green-600 text-white text-xs md:text-sm font-semibold">
                                WhatsApp
                            </a>
                        </div>
                        <div className="bg-blue-50 rounded-lg p-3">
                            <p className="text-gray-500 flex items-center gap-2"><Icon path={ICONS.map} /> पत्ता</p>
                            <a href={MAP_LINK} target="_blank" rel="noreferrer" className="font-semibold text-gray-800">
                                {shop.address || 'अकोला, महाराष्ट्र'}
                            </a>
                        </div>
                    </div>
                    {(shop.instagramUrl || shop.facebookUrl) && (
                        <div className="mt-3 flex flex-wrap gap-2">
                            {shop.instagramUrl && (
                                <a
                                    href={shop.instagramUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-2 rounded-lg bg-pink-50 px-3 py-2 text-sm font-bold text-pink-700 hover:bg-pink-100 md:text-base"
                                >
                                    {/* <Instagram className="h-4 w-4" /> */}
                                    Instagram
                                </a>
                            )}
                            {shop.facebookUrl && (
                                <a
                                    href={shop.facebookUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm font-bold text-blue-700 hover:bg-blue-100 md:text-base"
                                >
                                    {/* <Facebook className="h-4 w-4" /> */}
                                    Facebook
                                </a>
                            )}
                        </div>
                    )}
                </div>
            </section>

            {showShareModal && (
                <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center px-0 md:px-4">
                    <div className="w-full md:max-w-md rounded-t-2xl md:rounded-2xl bg-white shadow-xl border max-h-[85vh] overflow-y-auto">
                        <div className="flex items-center justify-between px-4 py-3 border-b sticky top-0 bg-white">
                            <h3 className="font-semibold text-gray-800">दर शेअर करा</h3>
                            <button onClick={closeShareModal} className="p-1 rounded hover:bg-gray-100 text-gray-600" aria-label="बंद करा">
                                <Icon path={ICONS.close} className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-4 space-y-3">
                            <button onClick={handleGeneralShare} className="w-full text-left px-4 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 font-medium">
                                सामान्य शेअर
                            </button>
                            <button
                                onClick={() => {
                                    setShowWhatsappInput((prev) => !prev);
                                    setShareError('');
                                }}
                                className="w-full text-left px-4 py-3 rounded-xl bg-green-100 hover:bg-green-200 font-medium text-green-800"
                            >
                                WhatsApp वर पाठवा
                            </button>
                            {showWhatsappInput && (
                                <div className="space-y-2">
                                    <input
                                        type="tel"
                                        inputMode="numeric"
                                        placeholder="WhatsApp नंबर टाका (उदा. 9198XXXXXXXX)"
                                        value={shareWhatsappNumber}
                                        onChange={(e) => setShareWhatsappNumber(e.target.value)}
                                        className="w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-green-300"
                                    />
                                    <button onClick={handleDirectWhatsappShare} className="w-full text-left px-4 py-3 rounded-xl bg-green-600 hover:bg-green-700 font-medium text-white">
                                        पाठवा
                                    </button>
                                </div>
                            )}
                            <button onClick={handleDownloadImage} className="w-full text-left px-4 py-3 rounded-xl bg-blue-100 hover:bg-blue-200 font-medium text-blue-800 inline-flex items-center gap-2">
                                <Icon path={ICONS.image} className="w-4 h-4" />
                                इमेज डाउनलोड करा
                            </button>
                            {shareError && <p className="text-sm text-red-600 pt-1">{shareError}</p>}
                        </div>
                    </div>
                </div>
            )}

            <WebreichBranding className="relative mt-2" />
        </div>
    );
};

export default UserView;
