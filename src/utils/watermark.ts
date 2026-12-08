import { CLUB_IMAGES } from '../data/clubData';
import { sanitizeImageUrl } from './security';

export const DEFAULT_WATERMARK_LOGO = CLUB_IMAGES.clubCrest;

export function getEffectiveWatermarkLogoUrl(customLogoUrl?: string | null): string {
  const safe = sanitizeImageUrl(customLogoUrl);
  return safe || DEFAULT_WATERMARK_LOGO;
}

export interface CompressAndWatermarkOptions {
  maxWidth?: number;
  maxHeight?: number;
  maxChars?: number;
  watermarkLogoUrl?: string | null;
  watermarkEnabled?: boolean;
  isPortrait?: boolean;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

/**
 * Compresses an uploaded image file and bakes the club/protection logo watermark
 * directly into the exported image pixels so downloaded or extracted files remain protected.
 */
export async function compressAndWatermarkImageFile(
  file: File,
  options: CompressAndWatermarkOptions = {}
): Promise<string> {
  const {
    maxWidth = 720,
    maxHeight = 540,
    maxChars = 120000,
    watermarkLogoUrl,
    watermarkEnabled = true,
    isPortrait = false,
  } = options;

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  let { width, height } = img;
  if (width > maxWidth || height > maxHeight) {
    if (width / height > maxWidth / maxHeight) {
      height = Math.max(1, Math.round((height * maxWidth) / width));
      width = maxWidth;
    } else {
      width = Math.max(1, Math.round((width * maxHeight) / height));
      height = maxHeight;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return rawDataUrl;
  }

  ctx.drawImage(img, 0, 0, width, height);

  if (watermarkEnabled) {
    const logoSrc = getEffectiveWatermarkLogoUrl(watermarkLogoUrl);
    try {
      const logoImg = await loadImageElement(logoSrc);
      const logoRatio =
        logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0
          ? logoImg.naturalWidth / logoImg.naturalHeight
          : 1;

      if (isPortrait) {
        // Subtle corner stamp at bottom-right so faces remain completely clear
        const targetW = Math.max(26, Math.min(64, Math.round(width * 0.2)));
        const targetH = Math.max(26, Math.round(targetW / logoRatio));
        const margin = Math.max(6, Math.round(Math.min(width, height) * 0.04));
        const x = Math.max(margin, width - targetW - margin);
        const y = Math.max(margin, height - targetH - margin);

        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        ctx.shadowBlur = 5;
        ctx.drawImage(logoImg, x, y, targetW, targetH);
        ctx.restore();
      } else {
        // 1. Subtle center protection watermark across the main frame
        const centerW = Math.max(64, Math.min(200, Math.round(width * 0.26)));
        const centerH = Math.max(64, Math.round(centerW / logoRatio));
        ctx.save();
        ctx.globalAlpha = 0.2;
        ctx.drawImage(
          logoImg,
          Math.round((width - centerW) / 2),
          Math.round((height - centerH) / 2),
          centerW,
          centerH
        );
        ctx.restore();

        // 2. Crisp corner protection badge at bottom-right
        const cornerW = Math.max(42, Math.min(96, Math.round(width * 0.13)));
        const cornerH = Math.max(42, Math.round(cornerW / logoRatio));
        const margin = Math.max(10, Math.round(Math.min(width, height) * 0.035));
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 6;
        ctx.drawImage(logoImg, width - cornerW - margin, height - cornerH - margin, cornerW, cornerH);
        ctx.restore();
      }
    } catch {
      // If watermark logo asset fails to decode, keep compressed photo
    }
  }

  const qualities = [0.64, 0.48, 0.36, 0.28];
  let out = canvas.toDataURL('image/jpeg', qualities[0]);
  for (let i = 1; i < qualities.length && out.length > maxChars; i++) {
    out = canvas.toDataURL('image/jpeg', qualities[i]);
  }
  return out;
}

/**
 * Compresses an uploaded protection logo while preserving transparency (PNG/WebP).
 */
export async function compressWatermarkLogoFile(
  file: File,
  maxChars = 140000
): Promise<string> {
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const sizes = [220, 160, 120];
  for (const maxDim of sizes) {
    let { width, height } = img;
    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.max(1, Math.round((height * maxDim) / width));
        width = maxDim;
      } else {
        width = Math.max(1, Math.round((width * maxDim) / height));
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const pngUrl = canvas.toDataURL('image/png');
    if (pngUrl.length <= maxChars) return pngUrl;

    const webpUrl = canvas.toDataURL('image/webp', 0.82);
    if (webpUrl.length <= maxChars) return webpUrl;
  }

  return canvasFallbackWebp(img, maxChars);
}

function canvasFallbackWebp(img: HTMLImageElement, maxChars: number): string {
  const maxDim = 96;
  const ratio = img.width && img.height ? img.width / img.height : 1;
  const width = ratio >= 1 ? maxDim : Math.max(1, Math.round(maxDim * ratio));
  const height = ratio >= 1 ? Math.max(1, Math.round(maxDim / ratio)) : maxDim;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(img, 0, 0, width, height);
  const out = canvas.toDataURL('image/webp', 0.65);
  return out.length <= maxChars ? out : canvas.toDataURL('image/jpeg', 0.6);
}

export interface PersonalityPortraitRenderOptions {
  name: string;
  role: string;
  category: string;
  era?: string;
  badge?: string;
  sourceImage?: string | null;
  watermarkLogoUrl?: string | null;
  maxChars?: number;
}

function drawCoverTop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetX: number,
  targetY: number,
  targetW: number,
  targetH: number
) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  if (!imgW || !imgH) return;
  const scale = Math.max(targetW / imgW, targetH / imgH);
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  const dx = targetX + (targetW - drawW) / 2;
  const dy = targetY + Math.min(0, (targetH - drawH) * 0.14);
  ctx.drawImage(img, dx, dy, drawW, drawH);
}

function fitArabicLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  initialSize: number,
  minSize: number,
  weight: string,
  fontFamily: string
): { size: number; text: string } {
  const clean = text.trim();
  let size = initialSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${fontFamily}`;
    if (ctx.measureText(clean).width <= maxWidth) {
      return { size, text: clean };
    }
    size -= 2;
  }
  ctx.font = `${weight} ${minSize}px ${fontFamily}`;
  let truncated = clean;
  while (truncated.length > 3 && ctx.measureText(`${truncated}...`).width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  return {
    size: minSize,
    text: truncated.length < clean.length ? `${truncated}...` : truncated,
  };
}

/**
 * Generates a vertical 4:5 club portrait card image (480x600) with optional source photo,
 * Arabic RTL typography plaque, and embedded protection watermark logo.
 */
export async function generatePersonalityPortraitImage(
  options: PersonalityPortraitRenderOptions
): Promise<string> {
  const {
    name,
    role,
    category,
    era,
    badge,
    sourceImage,
    watermarkLogoUrl,
    maxChars = 145000,
  } = options;

  try {
    if (typeof document !== 'undefined' && 'fonts' in document) {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 1000)),
      ]);
    }
  } catch {
    // Ignore font readiness failures
  }

  const width = 480;
  const height = 600;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر تهيئة أداة توليد الصورة');
  }

  const logoSrc = getEffectiveWatermarkLogoUrl(watermarkLogoUrl);
  let logoImg: HTMLImageElement | null = null;
  try {
    logoImg = await loadImageElement(logoSrc);
  } catch {
    logoImg = null;
  }

  let faceImg: HTMLImageElement | null = null;
  const safeSource = sanitizeImageUrl(sourceImage);
  if (safeSource) {
    try {
      faceImg = await loadImageElement(safeSource);
    } catch {
      faceImg = null;
    }
  }

  const renderPortrait = (includeFace: boolean) => {
    // 1. Base crimson-to-obsidian studio backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#2B0A10');
    bgGrad.addColorStop(0.55, '#190509');
    bgGrad.addColorStop(1, '#100305');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle radial spotlight
    const glowGrad = ctx.createRadialGradient(width / 2, 195, 20, width / 2, 195, 250);
    glowGrad.addColorStop(0, 'rgba(200, 16, 46, 0.34)');
    glowGrad.addColorStop(1, 'rgba(200, 16, 46, 0)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(0, 0, width, height);

    // 2. Portrait visual area
    const photoZoneHeight = 425;
    if (includeFace && faceImg) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, width, photoZoneHeight);
      ctx.clip();
      drawCoverTop(ctx, faceImg, 0, 0, width, photoZoneHeight);
      ctx.restore();

      // Blend bottom edge into dark plaque
      const fadeGrad = ctx.createLinearGradient(0, 230, 0, photoZoneHeight + 16);
      fadeGrad.addColorStop(0, 'rgba(16, 3, 5, 0)');
      fadeGrad.addColorStop(0.6, 'rgba(16, 3, 5, 0.55)');
      fadeGrad.addColorStop(1, '#120306');
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(0, 230, width, photoZoneHeight + 16 - 230);
    } else {
      // Studio heritage crest & geometric rings when no face photo is supplied
      ctx.save();
      ctx.strokeStyle = 'rgba(212, 175, 55, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(width / 2, 198, 128, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(200, 16, 46, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(width / 2, 198, 102, 0, Math.PI * 2);
      ctx.stroke();

      if (logoImg) {
        const ratio =
          logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0
            ? logoImg.naturalWidth / logoImg.naturalHeight
            : 1;
        const crestW = 132;
        const crestH = Math.round(crestW / ratio);
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 18;
        ctx.drawImage(logoImg, (width - crestW) / 2, 198 - crestH / 2, crestW, crestH);
      }
      ctx.restore();
    }

    // 3. Heritage border & top crimson accent strip
    ctx.fillStyle = '#C8102E';
    ctx.fillRect(0, 0, width, 6);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(14, 18, width - 28, height - 32);

    // 4. Protection watermark logo (corner badge + faint center imprint on photo)
    if (logoImg) {
      const logoRatio =
        logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0
          ? logoImg.naturalWidth / logoImg.naturalHeight
          : 1;

      if (includeFace && faceImg) {
        const faintW = 110;
        const faintH = Math.round(faintW / logoRatio);
        ctx.save();
        ctx.globalAlpha = 0.16;
        ctx.drawImage(logoImg, (width - faintW) / 2, 145, faintW, faintH);
        ctx.restore();
      }

      const cornerW = 46;
      const cornerH = Math.round(cornerW / logoRatio);
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 6;
      ctx.drawImage(logoImg, 28, 30, cornerW, cornerH);
      ctx.restore();
    }

    // Top-right club tag
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = "700 13px 'Cairo', 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillStyle = 'rgba(243, 198, 119, 0.92)';
    ctx.fillText('بورطري · نادي الشباب الأصيلي', width - 28, 52);
    ctx.restore();

    // 5. Lower editorial plaque background
    const plaqueGrad = ctx.createLinearGradient(0, 390, 0, height);
    plaqueGrad.addColorStop(0, 'rgba(18, 3, 6, 0.9)');
    plaqueGrad.addColorStop(1, '#100305');
    ctx.fillStyle = plaqueGrad;
    ctx.fillRect(15, 395, width - 30, height - 410);

    // Gold accent rule above text
    ctx.fillStyle = '#C8102E';
    ctx.fillRect(width - 96, 408, 66, 3);

    // Typography (RTL right-aligned)
    const maxTextWidth = width - 64;
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';

    const metaParts = [category.trim(), era?.trim()].filter(Boolean).join(' · ');
    const metaFit = fitArabicLine(
      ctx,
      metaParts || 'شخصيات الفريق',
      maxTextWidth,
      14,
      11,
      '700',
      "'Cairo', 'IBM Plex Sans Arabic', sans-serif"
    );
    ctx.font = `700 ${metaFit.size}px 'Cairo', 'IBM Plex Sans Arabic', sans-serif`;
    ctx.fillStyle = '#F3C677';
    ctx.fillText(metaFit.text, width - 30, 438);

    const nameFit = fitArabicLine(
      ctx,
      name.trim() || 'شخصية النادي',
      maxTextWidth,
      30,
      18,
      '800',
      "'Cairo', 'IBM Plex Sans Arabic', sans-serif"
    );
    ctx.font = `800 ${nameFit.size}px 'Cairo', 'IBM Plex Sans Arabic', sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(nameFit.text, width - 30, 478);

    const roleFit = fitArabicLine(
      ctx,
      role.trim() || category.trim(),
      maxTextWidth,
      17,
      12,
      '600',
      "'IBM Plex Sans Arabic', 'Cairo', sans-serif"
    );
    ctx.font = `600 ${roleFit.size}px 'IBM Plex Sans Arabic', 'Cairo', sans-serif`;
    ctx.fillStyle = '#E5E5E5';
    ctx.fillText(roleFit.text, width - 30, 512);

    // Footer bar inside plaque
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(30, 535);
    ctx.lineTo(width - 30, 535);
    ctx.stroke();

    const footerRight = badge?.trim() && badge.trim() !== category.trim() ? badge.trim() : 'تأسس سنة 1956 · أصيلة';
    ctx.font = "600 13px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.fillText(footerRight, width - 30, 562);

    ctx.textAlign = 'left';
    ctx.font = "700 12px 'Cairo', sans-serif";
    ctx.fillStyle = 'rgba(200, 16, 46, 0.95)';
    ctx.fillText('SHABAB ASSILAH', 30, 562);
    ctx.restore();
  };

  try {
    renderPortrait(Boolean(faceImg));
    // Verify canvas is not tainted
    canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    renderPortrait(false);
  }

  const qualities = [0.78, 0.62, 0.48, 0.36];
  let out = canvas.toDataURL('image/jpeg', qualities[0]);
  for (let i = 1; i < qualities.length && out.length > maxChars; i++) {
    out = canvas.toDataURL('image/jpeg', qualities[i]);
  }
  return out;
}

export interface RegistrationReceiptRenderOptions {
  referenceCode: string;
  playerName: string;
  guardianName: string;
  phone: string;
  category: string;
  preferredPosition: string;
  birthYear?: string;
  submittedAt: string;
  status: string;
  trialDate?: string;
  adminNote?: string;
  watermarkLogoUrl?: string | null;
}

/**
 * Renders an official RTL Academy registration receipt card as a PNG data URL
 * stamped with the club crest and protection watermark logo so parents can save/print it.
 */
export async function generateRegistrationReceiptImage(
  options: RegistrationReceiptRenderOptions
): Promise<string> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise<void>((resolve) => window.setTimeout(resolve, 1000)),
      ]);
    } catch {
      // ignore font loading timeout
    }
  }

  const width = 640;
  const height = 820;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const logoSrc = getEffectiveWatermarkLogoUrl(options.watermarkLogoUrl);
  let logoImg: HTMLImageElement | null = null;
  try {
    logoImg = await loadImageElement(logoSrc);
  } catch {
    logoImg = null;
  }

  // Clean paper-ivory background
  ctx.fillStyle = '#FAFAFA';
  ctx.fillRect(0, 0, width, height);

  // Outer frame
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(24, 24, width - 48, height - 48);
  ctx.strokeStyle = '#E5E5E5';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Crimson header band
  ctx.fillStyle = '#1A0509';
  ctx.fillRect(24, 24, width - 48, 138);
  ctx.fillStyle = '#C8102E';
  ctx.fillRect(24, 24, width - 48, 7);

  if (logoImg) {
    const ratio =
      logoImg.naturalWidth > 0 && logoImg.naturalHeight > 0
        ? logoImg.naturalWidth / logoImg.naturalHeight
        : 1;
    const crestW = 72;
    const crestH = Math.round(crestW / ratio);
    ctx.drawImage(logoImg, width - 54 - crestW, 52, crestW, crestH);

    // Subtle background watermark on the receipt body
    const wmW = 220;
    const wmH = Math.round(wmW / ratio);
    ctx.save();
    ctx.globalAlpha = 0.06;
    ctx.drawImage(logoImg, (width - wmW) / 2, 370, wmW, wmH);
    ctx.restore();
  }

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.font = "700 13px 'Cairo', 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillStyle = '#F3C677';
  ctx.fillText('نادي الشباب الأصيلي لكرة القدم · تأسس 1956', width - 144, 72);

  ctx.font = "800 24px 'Cairo', 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('وصل التسجيل في المدرسة الرياضية', width - 144, 108);

  ctx.font = "500 13px 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillStyle = '#D4D4D4';
  ctx.fillText('فضاء تتبع طلبات الانخراط والتأطير القاعدي', width - 144, 136);
  ctx.restore();

  // Reference Code highlight box
  ctx.fillStyle = '#F9F9F9';
  ctx.fillRect(52, 186, width - 104, 78);
  ctx.strokeStyle = '#E5E5E5';
  ctx.lineWidth = 1;
  ctx.strokeRect(52, 186, width - 104, 78);

  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.font = "600 13px 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillStyle = '#737373';
  ctx.fillText('رقم ملف التسجيل المرجعي', width - 74, 214);

  ctx.font = "700 13px 'IBM Plex Sans Arabic', sans-serif";
  const statusColor =
    options.status === 'مقبول'
      ? '#15803D'
      : options.status === 'مؤجل'
        ? '#C8102E'
        : '#B45309';
  ctx.fillStyle = statusColor;
  ctx.fillText(`الحالة: ${options.status}`, width - 74, 242);

  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.font = "700 22px monospace";
  ctx.fillStyle = '#C8102E';
  ctx.fillText(options.referenceCode, 74, 232);
  ctx.restore();

  // Structured details rows
  const rows: Array<[string, string]> = [
    ['الاسم الكامل للاعب', options.playerName],
    ['اسم ولي الأمر', options.guardianName],
    ['رقم الهاتف للتواصل', options.phone],
    ['الفئة العمرية', options.category],
    ['المركز المفضل', options.preferredPosition],
    ...(options.birthYear ? [['سنة الميلاد', options.birthYear] as [string, string]] : []),
    ['تاريخ إرسال الطلب', options.submittedAt],
    ...(options.trialDate ? [['موعد الحصة التجريبية', options.trialDate] as [string, string]] : []),
    ...(options.adminNote ? [['ملاحظة الإدارة التقنية', options.adminNote] as [string, string]] : []),
  ];

  let y = 304;
  for (const [label, value] of rows) {
    ctx.save();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = "600 13px 'IBM Plex Sans Arabic', sans-serif";
    ctx.fillStyle = '#737373';
    ctx.fillText(label, width - 54, y);

    const fit = fitArabicLine(
      ctx,
      value,
      320,
      15,
      12,
      '700',
      "'Cairo', 'IBM Plex Sans Arabic', sans-serif"
    );
    ctx.textAlign = 'left';
    ctx.font = `700 ${fit.size}px 'Cairo', 'IBM Plex Sans Arabic', sans-serif`;
    ctx.fillStyle = '#171717';
    ctx.fillText(fit.text, 54, y);
    ctx.restore();

    ctx.strokeStyle = '#F0F0F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(54, y + 16);
    ctx.lineTo(width - 54, y + 16);
    ctx.stroke();

    y += 42;
  }

  // Footer note
  ctx.save();
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.font = "500 12px 'IBM Plex Sans Arabic', sans-serif";
  ctx.fillStyle = '#525252';
  ctx.fillText('المكان: ملحق الملعب البلدي لأصيلة · يرجى الاحتفاظ بهذا الوصل لإتمام التسجيل', width - 54, height - 56);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

