const SERVICE_UUIDS = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
];

let device = null;
let characteristic = null;
let printQueue = Promise.resolve();

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const toText = (value) => String(value ?? '').trim();

const canWrite = (item) => item?.properties?.write || item?.properties?.writeWithoutResponse;

export const isBluetoothThermalPrintSupported = () =>
  typeof navigator !== 'undefined' && Boolean(navigator.bluetooth);

export const isThermalPrinterConnected = () =>
  Boolean(device?.gatt?.connected && characteristic);

const resetConnection = () => {
  characteristic = null;
};

const findWritableCharacteristic = async (targetDevice) => {
  const server = targetDevice.gatt.connected ? targetDevice.gatt : await targetDevice.gatt.connect();
  const services = await server.getPrimaryServices();

  for (const service of services) {
    const characteristics = await service.getCharacteristics();
    const writable = characteristics.find(canWrite);
    if (writable) return writable;
  }

  throw new Error('No writable printer characteristic was found.');
};

const connectDevice = async (targetDevice) => {
  device = targetDevice;
  device.removeEventListener?.('gattserverdisconnected', resetConnection);
  device.addEventListener?.('gattserverdisconnected', resetConnection);
  characteristic = await findWritableCharacteristic(device);
  return device;
};

export const connectThermalPrinter = async () => {
  if (!isBluetoothThermalPrintSupported()) {
    throw new Error('Bluetooth printing is supported only in Chrome or Edge with Web Bluetooth enabled.');
  }

  if (isThermalPrinterConnected()) return device;

  const rememberedDevices = navigator.bluetooth.getDevices ? await navigator.bluetooth.getDevices() : [];
  for (const rememberedDevice of rememberedDevices) {
    try {
      return await connectDevice(rememberedDevice);
    } catch {
      // Try the next remembered printer, then fall back to the device picker.
    }
  }

  const selectedDevice = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: SERVICE_UUIDS,
  });

  return connectDevice(selectedDevice);
};

export const disconnectThermalPrinter = () => {
  if (device?.gatt?.connected) device.gatt.disconnect();
  resetConnection();
};

const fitText = (ctx, text, maxWidth, startSize, weight = 700) => {
  let size = startSize;
  do {
    ctx.font = `${weight} ${size}px "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif`;
    if (ctx.measureText(text).width <= maxWidth || size <= 12) return size;
    size -= 1;
  } while (size > 12);
  return size;
};

const wrapText = (ctx, text, maxWidth) => {
  const words = toText(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';

  const pushLongWord = (word) => {
    let chunk = '';
    [...word].forEach((char) => {
      const next = `${chunk}${char}`;
      if (ctx.measureText(next).width > maxWidth && chunk) {
        lines.push(chunk);
        chunk = char;
      } else {
        chunk = next;
      }
    });
    if (chunk) line = chunk;
  };

  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
    } else {
      if (line) lines.push(line);
      if (ctx.measureText(word).width > maxWidth) {
        pushLongWord(word);
      } else {
        line = word;
      }
    }
  });

  if (line) lines.push(line);
  return lines.length ? lines : [''];
};

const drawWrappedText = (ctx, text, x, y, maxWidth, lineHeight, align = 'left') => {
  const lines = wrapText(ctx, text, maxWidth);
  ctx.textAlign = align;
  lines.forEach((line, index) => {
    ctx.fillText(line, x, y + index * lineHeight);
  });
  ctx.textAlign = 'left';
  return lines.length * lineHeight;
};

const drawInfoLine = (ctx, label, value, y, width, padding) => {
  const safeValue = toText(value);
  if (!safeValue) return y;

  ctx.font = '600 17px "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif';
  ctx.fillStyle = '#222222';
  ctx.fillText(`${label}:`, padding, y);
  ctx.font = '500 17px "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif';
  const nextY = y + drawWrappedText(ctx, safeValue, padding + 96, y, width - padding * 2 - 96, 21);
  return nextY + 3;
};

const renderReceiptCanvas = async ({ shopName, title, dateText, customerName, phone, address, rows }) => {
  await document.fonts?.ready;

  const width = 384;
  const padding = 14;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = 2200;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Unable to create print canvas.');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textBaseline = 'top';

  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, width, 108);
  ctx.fillStyle = '#ffffff';
  fitText(ctx, toText(shopName) || 'Jewellers', width - padding * 2, 23, 800);
  ctx.textAlign = 'center';
  ctx.fillText(toText(shopName) || 'Jewellers', width / 2, 12);
  fitText(ctx, toText(title) || 'Estimate', width - padding * 2, 19, 800);
  ctx.fillText(toText(title) || 'Estimate', width / 2, 43);
  ctx.font = '600 14px "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif';
  ctx.fillText(toText(dateText), width / 2, 74);
  ctx.textAlign = 'left';

  let y = 122;
  ctx.fillStyle = '#111111';
  ctx.font = '800 16px "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif';
  ctx.fillText('Customer Details', padding, y);
  y += 25;
  y = drawInfoLine(ctx, 'Name', customerName, y, width, padding);
  y = drawInfoLine(ctx, 'Phone', phone, y, width, padding);
  y = drawInfoLine(ctx, 'Address', address, y, width, padding);

  y += 8;
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();
  y += 13;

  rows.forEach((row) => {
    const label = toText(row.label);
    const value = toText(row.value);
    const fontWeight = row.strong ? 800 : 600;
    const fontSize = row.strong ? 20 : 18;
    const lineHeight = row.strong ? 25 : 23;

    if (row.divider) {
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padding, y);
      ctx.lineTo(width - padding, y);
      ctx.stroke();
      y += 12;
    }

    ctx.fillStyle = '#111111';
    ctx.font = `${fontWeight} ${fontSize}px "Noto Sans Devanagari", "Nirmala UI", Mangal, Arial, sans-serif`;
    const labelHeight = drawWrappedText(ctx, label, padding, y, 220, lineHeight);
    const valueHeight = drawWrappedText(ctx, value, width - padding, y, 126, lineHeight, 'right');
    y += Math.max(labelHeight, valueHeight) + 12;
  });

  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padding, y);
  ctx.lineTo(width - padding, y);
  ctx.stroke();
  y += 16;

  ctx.font = '700 13px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#111111';
  ctx.fillText('Thank you', width / 2, y);
  y += 36;

  const output = document.createElement('canvas');
  output.width = width;
  output.height = Math.ceil(y);
  output.getContext('2d').drawImage(canvas, 0, 0);
  return output;
};

const canvasToEscPosRaster = (canvas) => {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const bytesPerRow = Math.ceil(width / 8);
  const image = ctx.getImageData(0, 0, width, height).data;
  const raster = new Uint8Array(bytesPerRow * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const alpha = image[offset + 3];
      const luminance = image[offset] * 0.299 + image[offset + 1] * 0.587 + image[offset + 2] * 0.114;
      if (alpha > 80 && luminance < 190) {
        raster[y * bytesPerRow + (x >> 3)] |= 0x80 >> (x & 7);
      }
    }
  }

  const header = new Uint8Array([
    0x1b, 0x40,
    0x1d, 0x76, 0x30, 0x00,
    bytesPerRow & 0xff,
    (bytesPerRow >> 8) & 0xff,
    height & 0xff,
    (height >> 8) & 0xff,
  ]);
  const footer = new Uint8Array([0x0a, 0x0a, 0x0a]);
  const data = new Uint8Array(header.length + raster.length + footer.length);
  data.set(header, 0);
  data.set(raster, header.length);
  data.set(footer, header.length + raster.length);
  return data;
};

const writeBytes = async (bytes, chunkSize = 180) => {
  for (let index = 0; index < bytes.length; index += chunkSize) {
    const chunk = bytes.slice(index, index + chunkSize);
    if (characteristic.properties.writeWithoutResponse) {
      await characteristic.writeValueWithoutResponse(chunk);
    } else {
      await characteristic.writeValue(chunk);
    }
    await delay(2);
  }
};

export const printThermalReceipt = async (receipt) => {
  const job = printQueue.catch(() => {}).then(async () => {
    await connectThermalPrinter();
    const canvas = await renderReceiptCanvas(receipt);
    const bytes = canvasToEscPosRaster(canvas);
    try {
      await writeBytes(bytes);
    } catch (error) {
      if (!isThermalPrinterConnected()) throw error;
      await writeBytes(bytes, 20);
    }
  });

  printQueue = job.catch(() => {});
  return job;
};
