import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Printer, RotateCcw, Share2, X } from 'lucide-react';
import AdminShell from '../components/AdminShell';
import WebreichBranding from '../components/WebreichBranding';
import { savePrintEntry } from '../utils/printEntries';
import {
  disconnectThermalPrinter,
  isBluetoothThermalPrintSupported,
  isThermalPrinterConnected,
  printThermalReceipt,
} from '../utils/thermalPrinter';

const DEFAULT_SHOP = {
  shopName: 'Rajeshwar Jewellers',
  primaryColor: '#b45309',
  secondaryColor: '#eab308',
};

const toNum = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const formatNumber = (value, maximumFractionDigits = 2, minimumFractionDigits = 0) =>
  new Intl.NumberFormat('en-IN', {
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(toNum(value));

const formatMoney = (value) => formatNumber(value, 0);
const formatWeightNumber = (value) => formatNumber(value, 3, 3);

const formatRs = (value) => formatMoney(value);

const formatGram = (value) => {
  const n = toNum(value);
  return `${formatWeightNumber(n)} ग्रॅम`;
};

const formatExactNumberText = (value) => {
  const raw = String(value ?? '').trim();
  if (!raw) return '0';
  const negative = raw.startsWith('-');
  const unsigned = raw.replace(/^-/, '').replace(/,/g, '');
  const [wholeRaw = '0', fractionRaw = ''] = unsigned.split('.');
  const whole = (wholeRaw || '0').replace(/^0+(?=\d)/, '') || '0';
  const groupedWhole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${negative ? '-' : ''}${groupedWhole}${fractionRaw ? `.${fractionRaw}` : ''}`;
};

const formatExactRs = (value) => formatMoney(value);

const formatExactGram = (textValue, fallbackValue) => {
  if (textValue !== undefined && textValue !== null && String(textValue).trim() !== '') {
    return `${formatWeightNumber(textValue)} ग्रॅम`;
  }
  return formatGram(fallbackValue);
};

const formatExactPercent = (textValue, fallbackValue) => {
  if (textValue !== undefined && textValue !== null && String(textValue).trim() !== '') {
    return `${formatExactNumberText(textValue)}%`;
  }
  return `${formatNumber(fallbackValue)}%`;
};

const getRateDisplayName = (result) => result?.rateName || 'निवडलेला दर';

const getEstimateHeading = (result, isSell) => {
  if (isSell) return getRateDisplayName(result);
  return 'एस्टीमेट मोड अंदाज';
};

const getEstimateSubheading = (result, isSell) => {
  if (isSell) return 'विक्री एस्टीमेट';
  return getRateDisplayName(result);
};

const formatDate = (dateValue = new Date()) => {
  const date = dateValue instanceof Date ? dateValue : dateValue ? new Date(dateValue) : new Date();
  if (Number.isNaN(date.getTime())) return formatDate();
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${day}-${month}-${date.getFullYear()}`;
};

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const numberWordsBelowThousand = (num) => {
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  if (num < 20) return ones[num];
  if (num < 100) return `${tens[Math.floor(num / 10)]} ${ones[num % 10]}`.trim();
  return `${ones[Math.floor(num / 100)]} Hundred ${numberWordsBelowThousand(num % 100)}`.trim();
};

const amountInWords = (value) => {
  let amount = Math.round(toNum(value));
  if (!amount) return 'Zero Only';
  const parts = [];
  const crore = Math.floor(amount / 10000000);
  amount %= 10000000;
  const lakh = Math.floor(amount / 100000);
  amount %= 100000;
  const thousand = Math.floor(amount / 1000);
  amount %= 1000;
  if (crore) parts.push(`${numberWordsBelowThousand(crore)} Crore`);
  if (lakh) parts.push(`${numberWordsBelowThousand(lakh)} Lakh`);
  if (thousand) parts.push(`${numberWordsBelowThousand(thousand)} Thousand`);
  if (amount) parts.push(numberWordsBelowThousand(amount));
  return `${parts.join(' ')} Only`;
};

const setFittedCanvasFont = (ctx, text, maxWidth, startSize, weight = '600') => {
  let size = startSize;
  do {
    ctx.font = `${weight} ${size}px Arial, sans-serif`;
    if (ctx.measureText(String(text || '')).width <= maxWidth || size <= 18) return;
    size -= 2;
  } while (size > 18);
};

const readStoredResult = (type) => {
  if (typeof window === 'undefined') return null;
  try {
    const key = type === 'sell' ? 'sell_calculator_result' : 'purchase_calculator_result';
    const stored = sessionStorage.getItem(key);
    return stored ? JSON.parse(stored) : null;
  } catch {
    return null;
  }
};

const DetailRow = ({ label, value, strong, divider }) => (
  <div className={`flex items-center justify-between gap-3 py-2 ${divider ? 'mt-2 border-t-2 border-gray-900 pt-3' : 'border-b border-gray-100'} ${strong ? 'font-bold text-gray-950' : ''}`}>
    <span className="text-xl text-gray-600 md:text-xl">{label}</span>
    <span className={`text-right tabular-nums ${strong ? 'text-xl md:text-xl' : 'text-xl md:text-xl'}`}>{value}</span>
  </div>
);

const StatBox = ({ label, value }) => (
  <div className="min-w-0 border border-gray-900 bg-white px-3 py-2">
    <p className="text-xs font-semibold text-gray-500 md:text-sm">{label}</p>
    <p className="mt-0.5 truncate text-lg font-bold text-gray-950 tabular-nums md:text-xl">{value}</p>
  </div>
);

const makeShareRows = (result, isSell) => {
  if (!result) return [];
  if (isSell) {
    const rows = [
      ['निवडलेला दर', getRateDisplayName(result)],
      ['वजन', formatGram(result.weight)],
      ['दर', `${formatRs(result.rate)} / ग्रॅम`],
      ['रक्कम', formatRs(result.baseAmount)],
      [result.makingLabel || 'मजुरी', formatRs(result.makingAmount)],
    ];
    if (toNum(result.hallmark) > 0) rows.push(['हॉलमार्क चार्जेस(HUID)', formatRs(result.hallmark)]);
    if (toNum(result.stone) > 0) rows.push(['स्टोन चार्जेस', formatRs(result.stone)]);
    (result.otherCharges || [])
      .filter((charge) => toNum(charge.amount) > 0)
      .forEach((charge) => rows.push([charge.name || 'इतर खर्च', formatRs(charge.amount)]));
    rows.push(['रक्कम', formatRs(result.subtotal ?? toNum(result.baseAmount) + toNum(result.makingAmount) + toNum(result.hallmark) + toNum(result.stone) + toNum(result.otherTotal))]);
    rows.push([`GST (${formatNumber(result.gstPercent)}%)`, formatRs(result.gstAmount)]);
    rows.push(['एकूण रक्कम', formatRs(result.total)]);
    return rows;
  }

  return [
    ['निवडलेला दर', getRateDisplayName(result)],
    ['अंदाजे एकूण वजन', formatExactGram(result.grossWeightText, result.grossWeight)],
    ['अंदाजे नक्की वजन', formatExactGram(result.netWeightText, result.netWeight)],
    ['अंदाजे शुद्धता', formatExactPercent(result.purityText, result.purity)],
    ['अंदाजे शुध्द वजन', formatExactGram(result.fineWeightText, result.fineWeight)],
    ['भाव', `${formatExactRs(result.rateText ?? result.rate)} / ग्रॅम`],
    ['अंदाजे टोटल रक्कम', formatExactRs(result.amountText ?? result.amount)],
  ];
};

const buildPrintRows = (result, isSell) => {
  if (!result) return [];
  if (!isSell) {
    return [
      {
        particulars: result.rateName || 'Old Gold',
        grossWeight: formatWeightNumber(result.grossWeightText ?? result.grossWeight),
        netWeight: formatWeightNumber(result.netWeightText ?? result.netWeight),
        purity: formatExactNumberText(result.purityText ?? result.purity),
        fineWeight: formatWeightNumber(result.fineWeightText ?? result.fineWeight),
        rate: formatMoney(result.rateText ?? result.rate),
        amount: formatMoney(result.amountText ?? result.amount),
      },
    ];
  }

  const rows = [
    {
      particulars: result.rateName || 'Gold',
      grossWeight: formatWeightNumber(result.weight),
      netWeight: formatWeightNumber(result.weight),
      purity: '-',
      fineWeight: '-',
      rate: formatMoney(result.rate),
      amount: formatMoney(result.baseAmount),
    },
  ];
  if (toNum(result.makingAmount) > 0) rows.push({ particulars: result.makingLabel || 'Making', amount: formatMoney(result.makingAmount) });
  if (toNum(result.hallmark) > 0) rows.push({ particulars: 'Hallmark Charges(HUID)', amount: formatMoney(result.hallmark) });
  if (toNum(result.stone) > 0) rows.push({ particulars: 'Stone Charges', amount: formatMoney(result.stone) });
  (result.otherCharges || [])
    .filter((charge) => toNum(charge.amount) > 0)
    .forEach((charge) => rows.push({ particulars: charge.name || 'Other Charges', amount: formatMoney(charge.amount) }));
  if (toNum(result.gstAmount) > 0) rows.push({ particulars: `GST (${formatNumber(result.gstPercent)}%)`, amount: formatMoney(result.gstAmount) });
  return rows;
};

const buildThermalReceiptRows = (result, isSell) => {
  const rows = makeShareRows(result, isSell).slice(1);
  return rows.map(([label, value], index) => {
    const strong = isSell
      ? index === 2 || index === rows.length - 3 || index === rows.length - 1
      : index === rows.length - 1;
    return {
      label,
      value,
      strong,
      divider: strong,
    };
  });
};

const getThermalPrinterErrorMessage = (error) => {
  if (error?.name === 'NotFoundError') return 'Printer selection was cancelled.';
  if (error?.name === 'NetworkError') return 'Printer connection failed. Keep Bluetooth on and printer near this device.';
  return error?.message || 'Thermal print failed. Please check the printer and try again.';
};

const buildEstimatePrintHtml = ({ entry, result, isSell, shop }) => {
  const rows = buildPrintRows(result, isSell);
  const printTitle = isSell ? getRateDisplayName(result) : 'ESTIMATE MODE ANDAJ';
  const total = isSell ? result.total : result.amountText ?? result.amount;
  const totalText = formatMoney(total);
  const grossTotal = isSell ? formatWeightNumber(result.weight) : formatWeightNumber(result.grossWeightText ?? result.grossWeight);
  const netTotal = isSell ? formatWeightNumber(result.weight) : formatWeightNumber(result.netWeightText ?? result.netWeight);
  const fineTotal = isSell ? '-' : formatWeightNumber(result.fineWeightText ?? result.fineWeight);

  const tableRows = rows
    .map(
      (row, index) => `
        <tr>
          <td class="center">${index + 1}</td>
          <td>${escapeHtml(row.particulars || '')}</td>
          <td class="center">${escapeHtml(row.pcs || '')}</td>
          <td class="num">${escapeHtml(row.grossWeight || '')}</td>
          <td class="num">${escapeHtml(row.netWeight || '')}</td>
          <td class="num">${escapeHtml(row.purity || '')}</td>
          <td class="num">${escapeHtml(row.fineWeight || '')}</td>
          <td class="num">${escapeHtml(row.rate || '')}</td>
          <td class="num">${escapeHtml(row.amount || '')}</td>
        </tr>
      `,
    )
    .join('');

  return `
<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Estimate Print</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Times New Roman", Georgia, serif; color: #222; background: #fff; }
    .estimate { width: 100%; height: 138mm; border: 1.6px solid #222; border-radius: 8px; overflow: hidden; }
    .title { min-height: 24mm; display: flex; align-items: center; justify-content: center; border-bottom: 1.6px solid #222; padding: 2mm 6mm; text-align: center; font-size: 27px; font-weight: 700; font-style: italic; letter-spacing: .5px; line-height: 1.15; }
    .meta { display: grid; grid-template-columns: 1fr 38mm; border-bottom: 1.4px solid #222; min-height: 30mm; }
    .customer { padding: 2mm 3mm 1mm; font-size: 18px; font-weight: 700; line-height: 1.55; }
    .line { display: grid; grid-template-columns: 28mm 1fr; align-items: end; }
    .fill { min-height: 7mm; border-bottom: 1px solid #222; padding-left: 3mm; font-weight: 400; font-style: italic; }
    .datebox { border-left: 1.4px solid #222; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 17px; font-weight: 700; }
    .datebox span { display: block; margin-top: 4mm; font-size: 17px; font-weight: 400; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 16px; }
    th, td { border-right: 1.2px solid #222; padding: 2px 4px; vertical-align: top; }
    th:last-child, td:last-child { border-right: 0; }
    thead th { border-bottom: 1.4px solid #222; font-size: 17px; font-weight: 700; text-align: center; }
    tbody td { height: 9mm; }
    .body-space td { height: 67mm; }
    .no { width: 8mm; }
    .particulars { width: 42%; }
    .pcs { width: 10mm; }
    .wt, .purity, .rate { width: 18mm; }
    .amount { width: 24mm; }
    .center { text-align: center; }
    .num { text-align: right; font-family: Arial, sans-serif; }
    .total-row td { border-top: 1.5px solid #222; height: 9mm; font-weight: 700; }
    .words { border-top: 1.5px solid #222; height: 10mm; padding: 2mm 3mm; font-size: 17px; font-weight: 700; }
    .words span { font-weight: 400; margin-left: 3mm; }
    .shop { position: fixed; bottom: 8mm; left: 8mm; right: 8mm; text-align: center; font-size: 11px; color: #555; }
    @media print {
      body { width: 210mm; }
      .estimate { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <section class="estimate">
    <div class="title">${escapeHtml(printTitle)}</div>
    <div class="meta">
      <div class="customer">
        <div class="line"><div>Shri/Smt.</div><div class="fill">${escapeHtml(entry.customerName)}</div></div>
        <div class="line"><div>Address :</div><div class="fill">${escapeHtml(entry.address || '')}</div></div>
        <div class="line"><div>Phone No.</div><div class="fill">${escapeHtml(entry.phone)}</div></div>
      </div>
      <div class="datebox">Date<span>${escapeHtml(formatDate(entry.createdAt))}</span></div>
    </div>
    <table>
      <thead>
        <tr>
          <th class="no">No.</th>
          <th class="particulars">Particulars</th>
          <th class="pcs">Pcs.</th>
          <th class="wt">Gross Wt.</th>
          <th class="wt">Net Wt.</th>
          <th class="purity">Purity</th>
          <th class="wt">Fine Wt.</th>
          <th class="rate">Rate</th>
          <th class="amount">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
        <tr class="body-space"><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td><td></td></tr>
        <tr class="total-row">
          <td></td>
          <td>Total</td>
          <td></td>
          <td class="num">${escapeHtml(grossTotal)}</td>
          <td class="num">${escapeHtml(netTotal)}</td>
          <td></td>
          <td class="num">${escapeHtml(fineTotal)}</td>
          <td></td>
          <td class="num">${escapeHtml(totalText)}</td>
        </tr>
      </tbody>
    </table>
    <div class="words">In Words <span>${escapeHtml(amountInWords(total))}</span></div>
  </section>
  <div class="shop">${escapeHtml(shop.shopName || 'Rajeshwar Jewellers')}</div>
  <script>
    window.onload = function () {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;
};

const CalculatorResult = ({ type }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const result = location.state || readStoredResult(type);
  const shop = { ...DEFAULT_SHOP, ...(result?.shop || {}) };
  const isSell = type === 'sell';
  const [showShareModal, setShowShareModal] = useState(false);
  const [showWhatsappInput, setShowWhatsappInput] = useState(false);
  const [shareWhatsappNumber, setShareWhatsappNumber] = useState('');
  const [shareError, setShareError] = useState('');
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printForm, setPrintForm] = useState({ customerName: '', phone: '', address: '' });
  const [printError, setPrintError] = useState('');
  const [isThermalPrinting, setIsThermalPrinting] = useState(false);
  const [printerConnected, setPrinterConnected] = useState(() => isThermalPrinterConnected());

  const themeStyle = { background: `linear-gradient(135deg, ${shop.primaryColor}, ${shop.secondaryColor})` };
  const title = isSell ? 'विक्री ब्रेकडाउन' : 'खरेदी ब्रेकडाउन';
  const backPath = isSell ? '/sell-calculator' : '/purchase-calculator';
  const totalLabel = isSell ? 'अंतिम रक्कम' : 'अंतिम खरेदी रक्कम';
  const totalAmount = isSell ? result?.total : result?.amount;
  const totalAmountDisplay = isSell ? formatRs(totalAmount) : formatExactRs(result?.amountText ?? totalAmount);
  const shareRows = useMemo(() => makeShareRows(result, isSell), [result, isSell]);
  const estimateHeading = getEstimateHeading(result, isSell);
  const estimateSubheading = getEstimateSubheading(result, isSell);
  const [currentDateTime, setCurrentDateTime] = useState("");


  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();

      const formatted = now.toLocaleString("mr-IN", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });

      setCurrentDateTime(formatted.replace(/\s*रोजी\s*/g, ' ').replace(/\s+/g, ' ').trim());
    };

    updateDateTime();

    const timer = setInterval(updateDateTime, 1000);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setPrinterConnected(isThermalPrinterConnected());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const shareText = useMemo(() => {
    if (!result) return '';
    const subheadingLine = estimateSubheading !== getRateDisplayName(result) ? estimateSubheading : '';
    const lines = [
      `*${shop.shopName || 'Rajeshwar Jewellers'}*`,
      `*${estimateHeading}*`,
      subheadingLine,
      `*${totalLabel}:* ${totalAmountDisplay}`,
      '',
      ...shareRows.map(([label, value]) => `${label}: ${value}`),
      '',
      `तारीख: ${formatDate(result.calculatedAt)}`,
    ];
    return lines.filter(Boolean).join('\n');
  }, [estimateHeading, estimateSubheading, result, shareRows, shop.shopName, totalAmountDisplay, totalLabel]);

  const closeShareModal = () => {
    setShowShareModal(false);
    setShowWhatsappInput(false);
    setShareWhatsappNumber('');
    setShareError('');
  };

  const handleGeneralShare = async () => {
    try {
      const payload = {
        title: `${shop.shopName} - ${title}`,
        text: shareText,
        url: typeof window !== 'undefined' ? window.location.href : '',
      };
      if (navigator.share) {
        await navigator.share(payload);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText}\n${payload.url}`);
        alert('मजकूर कॉपी झाला.');
      } else {
        alert('या डिव्हाइसवर शेअर सुविधा उपलब्ध नाही.');
      }
      closeShareModal();
    } catch {
      // Share cancellation does not need an error message.
    }
  };

  const handleDirectWhatsappShare = () => {
    const number = shareWhatsappNumber.replace(/\D/g, '');
    if (!number || number.length < 10) {
      setShareError('कृपया योग्य WhatsApp नंबर टाका.');
      return;
    }
    window.open(`https://wa.me/${number}?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener,noreferrer');
    closeShareModal();
  };

  const handleDownloadImage = async () => {
    try {
      await document.fonts?.load('600 32px Arial').catch(() => { });
      const width = 900;
      const rowHeight = 54;
      const height = 240 + shareRows.length * rowHeight + 90;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('canvas');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);

      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, shop.primaryColor || '#b45309');
      grad.addColorStop(1, shop.secondaryColor || '#eab308');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, 190);

      ctx.fillStyle = '#ffffff';
      setFittedCanvasFont(ctx, shop.shopName || 'Rajeshwar Jewellers', width - 80, 34, '700');
      ctx.fillText(shop.shopName || 'Rajeshwar Jewellers', 40, 58);
      setFittedCanvasFont(ctx, estimateHeading, width - 80, 30, '700');
      ctx.fillText(estimateHeading, 40, 104);
      setFittedCanvasFont(ctx, `${totalLabel}: ${totalAmountDisplay}`, width - 80, 46, '800');
      ctx.fillText(`${totalLabel}: ${totalAmountDisplay}`, 40, 160);

      ctx.fillStyle = '#111827';
      setFittedCanvasFont(ctx, estimateSubheading, width - 80, 24, '600');
      ctx.fillText(estimateSubheading, 40, 225);

      let y = 260;
      shareRows.forEach(([label, value], index) => {
        ctx.fillStyle = index % 2 === 0 ? '#ffffff' : '#f9fafb';
        ctx.fillRect(40, y - 36, width - 80, rowHeight);
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = index === shareRows.length - 1 ? 2 : 1;
        ctx.strokeRect(40, y - 36, width - 80, rowHeight);
        ctx.fillStyle = '#374151';
        ctx.font = '600 24px Arial, sans-serif';
        ctx.fillText(label, 62, y);
        ctx.fillStyle = '#111827';
        ctx.textAlign = 'right';
        ctx.fillText(value, width - 62, y);
        ctx.textAlign = 'left';
        y += rowHeight;
      });

      ctx.fillStyle = '#6b7280';
      ctx.font = '18px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Powered by WebReich | ${formatDate(result.calculatedAt)}`, width / 2, height - 34);

      const link = document.createElement('a');
      link.href = canvas.toDataURL('image/png');
      link.download = `${(shop.shopName || 'calculator').replace(/[^\w\u0900-\u097F]+/g, '_')}_${type}_${formatDate(result.calculatedAt)}.png`;
      link.click();
      closeShareModal();
    } catch (error) {
      console.error(error);
      setShareError('इमेज डाउनलोड करताना अडचण आली. पुन्हा प्रयत्न करा.');
    }
  };

  const closePrintModal = () => {
    setShowPrintModal(false);
    setPrintError('');
  };

  const openBrowserPrintWindow = (entry) => {
    const printWindow = window.open('', '_blank', 'width=1000,height=700');
    if (!printWindow) return false;
    printWindow.document.open();
    printWindow.document.write(buildEstimatePrintHtml({ entry, result, isSell, shop }));
    printWindow.document.close();
    return true;
  };

  const handleDisconnectPrinter = () => {
    disconnectThermalPrinter();
    setPrinterConnected(false);
    setPrintError('Printer disconnected.');
  };

  const handlePrintSubmit = async (event) => {
    event.preventDefault();
    const customerName = printForm.customerName.trim();
    const phone = printForm.phone.replace(/\D/g, '');
    if (!customerName) {
      setPrintError('कृपया ग्राहकाचे नाव टाका.');
      return;
    }
    if (!phone || phone.length < 10) {
      setPrintError('कृपया योग्य फोन नंबर टाका.');
      return;
    }

    const entry = savePrintEntry({
      type,
      customerName,
      phone,
      address: printForm.address.trim(),
      shopName: shop.shopName || 'Rajeshwar Jewellers',
      totalAmount: isSell ? result.total : result.amountText ?? result.amount,
      totalDisplay: isSell ? formatRs(result.total) : formatExactRs(result.amountText ?? result.amount),
      rateName: result.rateName || '',
      result,
    });

    if (!isBluetoothThermalPrintSupported()) {
      if (!openBrowserPrintWindow(entry)) {
        setPrintError('Bluetooth print is not supported in this browser and popup print was blocked.');
        return;
      }
      setPrintForm({ customerName: '', phone: '', address: '' });
      closePrintModal();
      return;
    }

    setIsThermalPrinting(true);
    setPrintError('');
    try {
      await printThermalReceipt({
        shopName: shop.shopName || 'Rajeshwar Jewellers',
        title: estimateHeading,
        dateText: currentDateTime || formatDate(entry.createdAt),
        customerName,
        phone,
        address: printForm.address.trim(),
        rows: buildThermalReceiptRows(result, isSell),
      });
      setPrinterConnected(isThermalPrinterConnected());
      setPrintForm({ customerName: '', phone: '', address: '' });
      closePrintModal();
    } catch (error) {
      console.error(error);
      setPrinterConnected(isThermalPrinterConnected());
      setPrintError(getThermalPrinterErrorMessage(error));
    } finally {
      setIsThermalPrinting(false);
    }
  };

  return (
    <AdminShell title={shop.shopName || 'Rajeshwar Jewellers'} subtitle={title}>
      <main className="mx-auto  max-w-xl px-2 py-3 md:px-4">
        {!result ? (
          <section className="rounded-xl border bg-white p-5 text-center shadow-sm">
            <h2 className="text-xl font-bold text-gray-900">ब्रेकडाउन उपलब्ध नाही</h2>
            <p className="mt-2 text-gray-600">कृपया आधी कॅल्क्युलेटरमध्ये माहिती भरून कॅल्क्युलेट करा.</p>
            <Link to={backPath} className="mt-4 inline-flex items-center justify-center rounded-xl px-4 py-3 font-bold text-white" style={themeStyle}>
              कॅल्क्युलेटरकडे जा
            </Link>
          </section>
        ) : (
          <section className="overflow-hidden rounded-xl border bg-white  shadow-sm">
            <div className="p-4 text-white" style={themeStyle}>
              <p className="break-words text-xl font-semibold text-white/95">
                {estimateHeading}
              </p>

              {/* <p className="mt-0.5 break-words text-sm font-semibold text-white/80">
                {estimateSubheading}
              </p> */}

              <p className="mt-1 text-sm font-medium text-white/70">
                {currentDateTime}
              </p>
            </div>

            <div className="space-y-3 p-3 md:p-4  ">
              {isSell ? (
                <>
                  <div>
                    <DetailRow label="वजन" value={formatGram(result.weight)} />
                    <DetailRow label="भाव " value={`${formatRs(result.rate)} / ग्रॅम`} />
                    <DetailRow label="रक्कम" value={formatRs(result.baseAmount)} divider strong />
                    <DetailRow label={result.makingLabel || 'मजुरी'} value={formatRs(result.makingAmount)} />
                    {toNum(result.hallmark) > 0 && <DetailRow label="हॉलमार्क चार्जेस(HUID)" value={formatRs(result.hallmark)} />}
                    {toNum(result.stone) > 0 && <DetailRow label="स्टोन चार्जेस" value={formatRs(result.stone)} />}
                    {(result.otherCharges || [])
                      .filter((charge) => toNum(charge.amount) > 0)
                      .map((charge) => (
                        <DetailRow key={charge.id} label={charge.name || 'इतर खर्च'} value={formatRs(charge.amount)} />
                      ))}
                    <DetailRow label="रक्कम" value={formatRs(result.subtotal ?? toNum(result.baseAmount) + toNum(result.makingAmount) + toNum(result.hallmark) + toNum(result.stone) + toNum(result.otherTotal))} divider strong />
                    <DetailRow label={`GST (${formatNumber(result.gstPercent)}%)`} value={formatRs(result.gstAmount)} />
                    <DetailRow label="एकूण रक्कम" value={formatRs(result.total)} divider strong />
                  </div>
                </>
              ) : (
                <>
                  <div className="">
                    <DetailRow label="अंदाजे एकूण वजन" value={formatExactGram(result.grossWeightText, result.grossWeight)} />
                    <DetailRow label="अंदाजे नक्की वजन" value={formatExactGram(result.netWeightText, result.netWeight)} />
                    <DetailRow label="अंदाजे शुद्धता प्युरिटी" value={formatExactPercent(result.purityText, result.purity)} />
                    <DetailRow label="अंदाजे शुध्द वजन" value={formatExactGram(result.fineWeightText, result.fineWeight)} />
                  </div>
                  <div>
                    <DetailRow label="भाव" value={`${formatExactRs(result.rateText ?? result.rate)} / ग्रॅम`} />
                    <DetailRow label="अंदाजे टोटल रक्कम" value={formatExactRs(result.amountText ?? result.amount)} divider strong />
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-2 pt-10 pb-10 md:grid-cols-4">
                <button onClick={() => navigate(backPath)} className="inline-flex items-center justify-center gap-1 rounded-lg border bg-white px-2 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-50">
                  <ArrowLeft className="h-4 w-4" />
                  परत
                </button>
                <button onClick={() => setShowPrintModal(true)} className="inline-flex items-center justify-center gap-1 rounded-lg bg-gray-900 px-2 py-2.5 text-sm font-bold text-white hover:bg-gray-800">
                  <Printer className="h-4 w-4" />
                  प्रिंट
                </button>
                <button onClick={() => setShowShareModal(true)} className="inline-flex items-center justify-center gap-1 rounded-lg bg-indigo-600 px-2 py-2.5 text-sm font-bold text-white hover:bg-indigo-700">
                  <Share2 className="h-4 w-4" />
                  शेअर
                </button>
                <button onClick={() => navigate(backPath, { replace: true })} className="inline-flex items-center justify-center gap-1 rounded-lg px-2 py-2.5 text-sm font-bold text-white" style={themeStyle}>
                  <RotateCcw className="h-4 w-4" />
                  फॉर्म
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-0 md:items-center md:px-4">
          <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl border bg-white shadow-xl md:max-w-md md:rounded-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b bg-white px-4 py-3">
              <h3 className="font-semibold text-gray-800">ब्रेकडाउन शेअर करा</h3>
              <button onClick={closeShareModal} className="rounded p-1 text-gray-600 hover:bg-gray-100" aria-label="बंद करा">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 p-4">
              <button onClick={handleGeneralShare} className="w-full rounded-xl bg-gray-100 px-4 py-3 text-left font-medium hover:bg-gray-200">
                सामान्य शेअर
              </button>
              <button
                onClick={() => {
                  setShowWhatsappInput((prev) => !prev);
                  setShareError('');
                }}
                className="w-full rounded-xl bg-green-100 px-4 py-3 text-left font-medium text-green-800 hover:bg-green-200"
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
                    className="w-full rounded-lg border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-green-300"
                  />
                  <button onClick={handleDirectWhatsappShare} className="w-full rounded-xl bg-green-600 px-4 py-3 text-left font-medium text-white hover:bg-green-700">
                    पाठवा
                  </button>
                </div>
              )}
              <button onClick={handleDownloadImage} className="inline-flex w-full items-center gap-2 rounded-xl bg-blue-100 px-4 py-3 text-left font-medium text-blue-800 hover:bg-blue-200">
                <Download className="h-4 w-4" />
                इमेज डाउनलोड करा
              </button>
              {shareError && <p className="pt-1 text-sm text-red-600">{shareError}</p>}
            </div>
          </div>
        </div>
      )}

      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 px-0 md:items-center md:px-4">
          <form onSubmit={handlePrintSubmit} className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl border bg-white shadow-xl md:max-w-md md:rounded-2xl">
            <div className="sticky top-0 flex items-center justify-between border-b bg-white px-4 py-3">
              <h3 className="font-semibold text-gray-800">प्रिंटसाठी ग्राहक माहिती</h3>
              <button type="button" onClick={closePrintModal} className="rounded p-1 text-gray-600 hover:bg-gray-100" aria-label="बंद करा">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 p-4">
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">ग्राहकाचे नाव</span>
                <input
                  value={printForm.customerName}
                  onChange={(event) => setPrintForm((prev) => ({ ...prev, customerName: event.target.value }))}
                  className="w-full rounded-lg border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  placeholder="Shri/Smt."
                  autoFocus
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">फोन नंबर</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={printForm.phone}
                  onChange={(event) => setPrintForm((prev) => ({ ...prev, phone: event.target.value }))}
                  className="w-full rounded-lg border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  placeholder="उदा. 9822XXXXXX"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold text-gray-700">पत्ता</span>
                <input
                  value={printForm.address}
                  onChange={(event) => setPrintForm((prev) => ({ ...prev, address: event.target.value }))}
                  className="w-full rounded-lg border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-300"
                  placeholder="ऐच्छिक"
                />
              </label>
              <div className="rounded-lg border bg-gray-50 px-3 py-2 text-sm text-gray-700">
                {printerConnected
                  ? 'Bluetooth printer connected. It will stay connected until you disconnect.'
                  : 'On print, select the Shreyansh 588 Bluetooth printer once. Next prints reuse the same connection.'}
              </div>
              {printerConnected && (
                <button
                  type="button"
                  onClick={handleDisconnectPrinter}
                  className="w-full rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 font-bold text-red-700 hover:bg-red-100"
                >
                  Disconnect Printer
                </button>
              )}
              {printError && <p className="text-sm text-red-600">{printError}</p>}
              <button type="submit" disabled={isThermalPrinting} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gray-900 px-4 py-3 font-bold text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:bg-gray-500">
                <Printer className="h-4 w-4" />
                {isThermalPrinting ? 'Printing...' : 'सेव्ह करून प्रिंट करा'}
              </button>
            </div>
          </form>
        </div>
      )}

      <WebreichBranding />
    </AdminShell>
  );
};

export default CalculatorResult;
