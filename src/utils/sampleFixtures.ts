import QRCode from 'qrcode';
import type { PackageOrigin, PackageSideLabel, ProductCategory } from '../shared/types';

export interface SampleFixture {
  id: string;
  title: string;
  subtitle: string;
  expectedOutcome: string;
  productNameHint: string;
  category: ProductCategory;
  origin: PackageOrigin;
  buildFiles: () => Promise<Array<{ file: File; side: PackageSideLabel }>>;
}

async function canvasToPngFile(canvas: HTMLCanvasElement, filename: string): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to render sample package image.'));
        return;
      }
      resolve(new File([blob], filename, { type: 'image/png' }));
    }, 'image/png');
  });
}

async function drawQrOnCanvas(
  ctx: CanvasRenderingContext2D,
  payload: string,
  x: number,
  y: number,
  size: number
) {
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, payload, {
    width: size,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
  ctx.drawImage(qrCanvas, x, y, size, size);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export const SAMPLE_FIXTURES: SampleFixture[] = [
  {
    id: 'chips-fail',
    title: 'Classic Salted Potato Chips',
    subtitle: '2 sides · English · Misplaced FSSAI & QR MRP mismatch',
    expectedOutcome: 'Expected: FAIL + QR Discrepancy',
    productNameHint: 'Potato Chips (Classic Salted)',
    category: 'packaged_food',
    origin: 'domestic',
    buildFiles: async () => {
      // Front Panel
      const front = document.createElement('canvas');
      front.width = 800;
      front.height = 600;
      const fctx = front.getContext('2d')!;
      fctx.fillStyle = '#e2e8f0';
      fctx.fillRect(0, 0, 800, 600);
      drawRoundedRect(fctx, 110, 40, 580, 520, 24, '#1e3a8a', '#0f172a');
      drawRoundedRect(fctx, 130, 60, 540, 480, 16, '#f8fafc');
      // Veg green dot mark
      drawRoundedRect(fctx, 610, 85, 34, 34, 4, '#ffffff', '#15803d');
      fctx.beginPath();
      fctx.arc(627, 102, 9, 0, Math.PI * 2);
      fctx.fillStyle = '#15803d';
      fctx.fill();

      fctx.fillStyle = '#0f172a';
      fctx.font = 'bold 54px sans-serif';
      fctx.fillText('POTATO CHIPS', 165, 175);
      fctx.fillStyle = '#b45309';
      fctx.font = 'bold 28px sans-serif';
      fctx.fillText('CLASSIC SALTED', 165, 220);

      // Graphic crisp emblem
      fctx.beginPath();
      fctx.arc(400, 355, 88, 0, Math.PI * 2);
      fctx.fillStyle = '#fde68a';
      fctx.fill();
      fctx.strokeStyle = '#d97706';
      fctx.lineWidth = 4;
      fctx.stroke();
      fctx.fillStyle = '#78350f';
      fctx.font = 'bold 24px sans-serif';
      fctx.fillText('CRISPY WAFERS', 306, 363);

      fctx.fillStyle = '#0f172a';
      fctx.font = 'bold 24px sans-serif';
      fctx.fillText('NET WEIGHT: 120 g', 165, 505);

      // Back Panel (Matches SIH PPT Slide 2 violation scenario)
      const back = document.createElement('canvas');
      back.width = 900;
      back.height = 660;
      const bctx = back.getContext('2d')!;
      bctx.fillStyle = '#e2e8f0';
      bctx.fillRect(0, 0, 900, 660);
      drawRoundedRect(bctx, 40, 30, 820, 600, 18, '#fffbeb', '#334155');

      bctx.fillStyle = '#0f172a';
      bctx.font = 'bold 24px sans-serif';
      bctx.fillText('NET WEIGHT: 120g', 75, 90);
      bctx.font = 'bold 24px sans-serif';
      bctx.fillText('MRP: ₹ 40.00 (INCL. OF ALL TAXES)', 75, 132);
      bctx.font = '20px sans-serif';
      bctx.fillText('USP: ₹ 0.33 per g', 75, 168);

      bctx.font = 'bold 20px sans-serif';
      bctx.fillText('MFD: 01/05/2025', 75, 225);
      bctx.fillText('USE BY: 31/10/2025', 320, 225);
      bctx.fillText('BATCH NO.: A12345', 75, 265);

      bctx.font = 'bold 18px sans-serif';
      bctx.fillText('MANUFACTURED BY:', 75, 325);
      bctx.font = '18px sans-serif';
      bctx.fillText('ABC Foods Pvt. Ltd., 123 Industrial Area, Indore - 452001, MP, India', 75, 355);

      // Deliberate violation 1: Consumer care missing email & phone
      bctx.font = '18px sans-serif';
      bctx.fillText('CONSUMER CARE: Write to Indore Office', 75, 395);

      // Deliberate violation 2: 13-digit FSSAI Lic No embedded inside INGREDIENTS section
      drawRoundedRect(bctx, 75, 430, 540, 155, 8, '#fef3c7', '#b45309');
      bctx.fillStyle = '#0f172a';
      bctx.font = 'bold 18px sans-serif';
      bctx.fillText('INGREDIENTS:', 95, 462);
      bctx.font = '17px sans-serif';
      bctx.fillText('Potatoes, Edible Vegetable Oil, Iodised Salt.', 95, 492);
      bctx.fillText('Contains Added Flavour (Nature Identical).', 95, 520);
      bctx.fillStyle = '#991b1b';
      bctx.font = 'bold 17px sans-serif';
      bctx.fillText('LIC. NO. 1001402202711 (FSSAI)', 95, 555);

      // Real scannable QR code with intentional MRP discrepancy (₹45.00 vs ₹40.00 printed)
      await drawQrOnCanvas(
        bctx,
        JSON.stringify({ mrp: '45.00', net_quantity: '120g', batch_number: 'A12345', fssai: '1001402202711' }),
        660,
        410,
        165
      );
      bctx.fillStyle = '#334155';
      bctx.font = '13px monospace';
      bctx.fillText('SCAN DIGITAL LABEL', 668, 595);

      const frontFile = await canvasToPngFile(front, 'chips-front-panel.png');
      const backFile = await canvasToPngFile(back, 'chips-back-panel.png');
      return [
        { file: frontFile, side: 'front' },
        { file: backFile, side: 'back' },
      ];
    },
  },
  {
    id: 'chai-pass',
    title: 'Spiced Masala Chai Premix',
    subtitle: '2 sides · Bilingual (English + Hindi) · Full LMPC Compliance',
    expectedOutcome: 'Expected: PASS + QR Match',
    productNameHint: 'Masala Chai Premix',
    category: 'beverages',
    origin: 'domestic',
    buildFiles: async () => {
      const front = document.createElement('canvas');
      front.width = 800;
      front.height = 600;
      const fctx = front.getContext('2d')!;
      fctx.fillStyle = '#e2e8f0';
      fctx.fillRect(0, 0, 800, 600);
      drawRoundedRect(fctx, 110, 40, 580, 520, 20, '#14532d', '#0f172a');
      drawRoundedRect(fctx, 130, 60, 540, 480, 14, '#f0fdf4');

      drawRoundedRect(fctx, 610, 85, 34, 34, 4, '#ffffff', '#15803d');
      fctx.beginPath();
      fctx.arc(627, 102, 9, 0, Math.PI * 2);
      fctx.fillStyle = '#15803d';
      fctx.fill();

      fctx.fillStyle = '#14532d';
      fctx.font = 'bold 42px sans-serif';
      fctx.fillText('MASALA CHAI PREMIX', 165, 165);
      fctx.font = 'bold 30px sans-serif';
      fctx.fillStyle = '#166534';
      fctx.fillText('मसाला चाय प्रीमिक्स', 165, 215);

      fctx.fillStyle = '#334155';
      fctx.font = '22px sans-serif';
      fctx.fillText('Instant Cardamom & Ginger Tea Blend', 165, 270);

      fctx.fillStyle = '#0f172a';
      fctx.font = 'bold 24px sans-serif';
      fctx.fillText('Net Quantity: 250 g (शुद्ध भार: 250 ग्राम)', 165, 495);

      const back = document.createElement('canvas');
      back.width = 900;
      back.height = 660;
      const bctx = back.getContext('2d')!;
      bctx.fillStyle = '#e2e8f0';
      bctx.fillRect(0, 0, 900, 660);
      drawRoundedRect(bctx, 40, 30, 820, 600, 18, '#ffffff', '#334155');

      bctx.fillStyle = '#0f172a';
      bctx.font = 'bold 22px sans-serif';
      bctx.fillText('NET QUANTITY: 250 g (शुद्ध भार: 250 ग्राम)', 75, 85);
      bctx.fillText('MRP: ₹ 180.00 (Inclusive of all taxes) | सभी करों सहित', 75, 125);
      bctx.font = '19px sans-serif';
      bctx.fillText('USP: ₹ 0.72 per g', 75, 160);

      bctx.font = 'bold 19px sans-serif';
      bctx.fillText('DATE OF PKG / MFD: 15/06/2025', 75, 210);
      bctx.fillText('BEST BEFORE / USE BY: 14/12/2026', 440, 210);
      bctx.fillText('BATCH NO.: MC-2025-88', 75, 248);

      bctx.font = 'bold 18px sans-serif';
      bctx.fillText('MANUFACTURED & PACKED BY:', 75, 300);
      bctx.font = '18px sans-serif';
      bctx.fillText('Sahyadri Tea Craft Pvt. Ltd., Plot 45, Hadapsar Industrial Estate, Pune - 411013', 75, 330);
      bctx.fillText('CONSUMER CARE: 1800-111-2222 | Email: care@sahyadritea.in', 75, 368);

      drawRoundedRect(bctx, 75, 405, 540, 95, 8, '#f8fafc', '#cbd5e1');
      bctx.fillStyle = '#0f172a';
      bctx.font = 'bold 17px sans-serif';
      bctx.fillText('INGREDIENTS:', 92, 435);
      bctx.font = '17px sans-serif';
      bctx.fillText('Sugar, Milk Solids, Assam Tea Extract (12%), Cardamom, Ginger.', 92, 465);

      drawRoundedRect(bctx, 75, 520, 420, 75, 8, '#ecfdf5', '#15803d');
      bctx.fillStyle = '#14532d';
      bctx.font = 'bold 20px sans-serif';
      bctx.fillText('FSSAI Lic. No. 10014022027110', 95, 565);

      await drawQrOnCanvas(
        bctx,
        JSON.stringify({ mrp: '180.00', net_quantity: '250g', batch_number: 'MC-2025-88', fssai: '10014022027110' }),
        660,
        410,
        165
      );
      bctx.fillStyle = '#334155';
      bctx.font = '13px monospace';
      bctx.fillText('DIGITAL VERIFY QR', 672, 595);

      const frontFile = await canvasToPngFile(front, 'masala-chai-front.png');
      const backFile = await canvasToPngFile(back, 'masala-chai-back.png');
      return [
        { file: frontFile, side: 'front' },
        { file: backFile, side: 'back' },
      ];
    },
  },
  {
    id: 'honey-unverified',
    title: 'Wild Forest Honey (Glare / Ambiguous)',
    subtitle: '1 side only · Low-contrast blurry pricing & ambiguous date',
    expectedOutcome: 'Expected: UNVERIFIED (Needs Human Review)',
    productNameHint: 'Wild Forest Honey',
    category: 'packaged_food',
    origin: 'domestic',
    buildFiles: async () => {
      const side = document.createElement('canvas');
      side.width = 800;
      side.height = 600;
      const ctx = side.getContext('2d')!;
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, 0, 800, 600);
      drawRoundedRect(ctx, 90, 50, 620, 500, 18, '#fefce8', '#94a3b8');

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('WILD FOREST HONEY', 140, 125);
      ctx.font = '20px sans-serif';
      ctx.fillText('PKD DATE: 04/05/2026', 140, 185);
      ctx.fillText('BATCH: H-09', 140, 220);

      // Deliberately low-contrast / blurred glare region for MRP & Net Qty
      ctx.save();
      ctx.filter = 'blur(5px)';
      ctx.fillStyle = '#94a3b8';
      ctx.font = '18px sans-serif';
      ctx.fillText('MRP Rs 295.00 Incl taxes  Net Wt 500g', 140, 290);
      ctx.restore();

      // Glare streak over MRP
      const grad = ctx.createLinearGradient(120, 250, 520, 320);
      grad.addColorStop(0, 'rgba(255,255,255,0.1)');
      grad.addColorStop(0.5, 'rgba(255,255,255,0.85)');
      grad.addColorStop(1, 'rgba(255,255,255,0.1)');
      ctx.fillStyle = grad;
      ctx.fillRect(120, 255, 450, 55);

      ctx.fillStyle = '#475569';
      ctx.font = '17px sans-serif';
      ctx.fillText('Ingredients: 100% Pure Honey', 140, 365);
      ctx.fillText('FSSAI Lic. No. 11223344556677', 140, 405);

      const file = await canvasToPngFile(side, 'honey-glare-single-side.png');
      return [{ file, side: 'front' }];
    },
  },
];

let cachedThumbnailsPromise: Promise<Record<string, string>> | null = null;

export function getSampleThumbnails(): Promise<Record<string, string>> {
  if (cachedThumbnailsPromise) {
    return cachedThumbnailsPromise;
  }
  cachedThumbnailsPromise = (async () => {
    const entries = await Promise.all(
      SAMPLE_FIXTURES.map(async (fixture) => {
        try {
          const files = await fixture.buildFiles();
          const front = files[0]?.file;
          if (!front) return [fixture.id, ''] as const;
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(front);
          });
          return [fixture.id, dataUrl] as const;
        } catch {
          return [fixture.id, ''] as const;
        }
      })
    );
    const map: Record<string, string> = {};
    for (const [id, url] of entries) {
      if (url) map[id] = url;
    }
    return map;
  })();
  return cachedThumbnailsPromise;
}
