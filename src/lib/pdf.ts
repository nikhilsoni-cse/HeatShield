import { jsPDF } from 'jspdf';
import { getRiskStyle } from '../config/heatThresholds';
import type { Translations } from '../i18n/en';
import type { BreakLog, JobType, Language } from '../types';
import { formatWeatherAge } from './weather';

export interface PdfReportOptions {
  logs: BreakLog[];
  lang: Language;
  t: Translations;
  currentJobType: JobType;
  includeLocation: boolean;
}

export interface GeneratedPdf {
  blob: Blob;
  filename: string;
}

function getLast7DaysLogs(logs: BreakLog[]): BreakLog[] {
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
  return logs.filter((log) => new Date(log.startTime).getTime() >= cutoff);
}

function formatDateTime(iso: string, lang: Language): string {
  const date = new Date(iso);
  return date.toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function formatDuration(log: BreakLog, minUnit: string): string {
  if (log.durationSeconds < 60) {
    return `${Math.max(1, log.durationSeconds)}s`;
  }
  return `${log.durationMinutes} ${minUnit}`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates Hindi PDF pages via high-DPI HTML5 Canvas so Devanagari matras
 * and conjuncts shape accurately using the browser's HarfBuzz/DirectWrite engine,
 * completely offline with zero broken glyphs.
 */
function buildHindiPdf(
  weeklyLogs: BreakLog[],
  opts: PdfReportOptions,
): jsPDF {
  const { t, currentJobType, includeLocation } = opts;
  const pageW = 1240; // ~150 DPI A4 width (210mm)
  const pageH = 1754; // ~150 DPI A4 height (297mm)
  const margin = 64;
  const contentW = pageW - margin * 2;
  const fontStack = '"Noto Sans Devanagari", "Nirmala UI", Mangal, system-ui, sans-serif';

  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  const pdfW = doc.internal.pageSize.getWidth();
  const pdfH = doc.internal.pageSize.getHeight();

  const totalMinutes = weeklyLogs.reduce((acc, log) => acc + Math.max(log.durationMinutes, 0), 0);
  const totalSeconds = weeklyLogs.reduce((acc, log) => acc + log.durationSeconds, 0);
  const totalRestLabel =
    totalSeconds > 0 && totalMinutes === 0
      ? `${totalSeconds}s`
      : `${totalMinutes} ${t.logs.minUnit}`;
  const hasDemo = weeklyLogs.some((l) => l.isDemoData);

  const createCanvasPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = pageW;
    canvas.height = pageH;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, pageW, pageH);
    return { canvas, ctx };
  };

  let { canvas, ctx } = createCanvasPage();
  let pageCount = 0;

  const commitPage = () => {
    if (pageCount > 0) doc.addPage();
    const imgData = canvas.toDataURL('image/png');
    doc.addImage(imgData, 'PNG', 0, 0, pdfW, pdfH, undefined, 'FAST');
    pageCount += 1;
  };

  let y = margin;

  // Header band
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(0, 0, pageW, 138);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 38px ${fontStack}`;
  ctx.fillText(t.pdf.title, margin, 64);
  ctx.font = `22px ${fontStack}`;
  ctx.fillStyle = '#ffedd5';
  ctx.fillText(t.pdf.subtitle, margin, 106);

  y = 176;

  // Demo banner if applicable
  if (hasDemo) {
    ctx.fillStyle = '#fef3c7';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 2;
    ctx.fillRect(margin, y, contentW, 50);
    ctx.strokeRect(margin, y, contentW, 50);
    ctx.fillStyle = '#78350f';
    ctx.font = `bold 21px ${fontStack}`;
    ctx.fillText(`⚠ ${t.pdf.demoWarning}`, margin + 18, y + 32);
    y += 72;
  }

  // Summary cards
  const cardW = (contentW - 24) / 3;
  const stats = [
    { label: t.pdf.jobType, value: t.workRest.jobs[currentJobType] },
    { label: t.pdf.totalBreaks, value: String(weeklyLogs.length) },
    { label: t.pdf.totalDuration, value: totalRestLabel },
  ];
  stats.forEach((stat, idx) => {
    const x = margin + idx * (cardW + 12);
    ctx.fillStyle = '#f5f5f4';
    ctx.strokeStyle = '#d6d3d1';
    ctx.lineWidth = 1.5;
    ctx.fillRect(x, y, cardW, 92);
    ctx.strokeRect(x, y, cardW, 92);
    ctx.fillStyle = '#57534e';
    ctx.font = `18px ${fontStack}`;
    ctx.fillText(stat.label, x + 16, y + 32);
    ctx.fillStyle = '#0c0a09';
    ctx.font = `bold 26px ${fontStack}`;
    ctx.fillText(stat.value, x + 16, y + 70);
  });

  y += 116;

  ctx.fillStyle = '#57534e';
  ctx.font = `18px ${fontStack}`;
  ctx.fillText(`${t.pdf.generatedAt}: ${formatDateTime(new Date().toISOString(), 'hi')}`, margin, y);
  y += 30;

  // Table header
  const drawTableHeader = () => {
    ctx.fillStyle = '#1c1917';
    ctx.fillRect(margin, y, contentW, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 18px ${fontStack}`;
    ctx.fillText(t.pdf.colTime, margin + 12, y + 31);
    ctx.fillText(t.pdf.colHeat, margin + 255, y + 31);
    ctx.fillText(t.pdf.colJob, margin + 495, y + 31);
    ctx.fillText(t.pdf.colDuration, margin + 650, y + 31);
    ctx.fillText(t.pdf.colWeatherAge, margin + 765, y + 31);
    ctx.fillText(t.pdf.colLocation, margin + 945, y + 31);
    y += 48;
  };

  drawTableHeader();

  if (weeklyLogs.length === 0) {
    ctx.fillStyle = '#57534e';
    ctx.font = `22px ${fontStack}`;
    ctx.fillText(t.pdf.noBreaks, margin + 16, y + 48);
    y += 88;
  } else {
    weeklyLogs.forEach((log, idx) => {
      const rowH = includeLocation && log.location ? 76 : 62;
      if (y + rowH > pageH - 210) {
        commitPage();
        ({ canvas, ctx } = createCanvasPage());
        y = margin;
        drawTableHeader();
      }

      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#fafaf9';
      ctx.fillRect(margin, y, contentW, rowH);
      ctx.strokeStyle = '#e7e5e4';
      ctx.lineWidth = 1;
      ctx.strokeRect(margin, y, contentW, rowH);

      // Date & demo tag
      ctx.fillStyle = '#0c0a09';
      ctx.font = `bold 17px ${fontStack}`;
      const timeText = formatDateTime(log.startTime, 'hi');
      ctx.fillText(timeText, margin + 12, y + 28);
      ctx.fillStyle = '#57534e';
      ctx.font = `15px ${fontStack}`;
      const entryText = log.source === 'voice' ? t.breakAction.sourceVoice : t.breakAction.sourceTap;
      const demoTag = log.isDemoData ? ` • [${t.demo.shortBadge}]` : '';
      ctx.fillText(`${entryText}${demoTag}`, margin + 12, y + 50);

      // Risk pill & WBGT
      const rStyle = getRiskStyle(log.riskLevel);
      ctx.fillStyle = rStyle.pillHex;
      ctx.fillRect(margin + 255, y + 14, 108, 30);
      ctx.fillStyle = rStyle.textHex;
      ctx.font = `bold 16px ${fontStack}`;
      ctx.fillText(t.risk.levels[log.riskLevel].short, margin + 267, y + 35);
      ctx.fillStyle = '#0c0a09';
      ctx.font = `bold 17px ${fontStack}`;
      ctx.fillText(`${log.estimatedWbgtC.toFixed(1)}°C`, margin + 373, y + 35);

      // Job type
      ctx.fillStyle = '#0c0a09';
      ctx.font = `16px ${fontStack}`;
      ctx.fillText(t.workRest.jobs[log.jobType], margin + 495, y + 36);

      // Duration
      ctx.font = `bold 17px ${fontStack}`;
      ctx.fillText(formatDuration(log, t.logs.minUnit), margin + 650, y + 36);

      // Weather age
      const ageLabel = log.isDemoData
        ? t.demo.shortBadge
        : formatWeatherAge(log.weatherAgeMinutes, {
            ageMinShort: t.logs.ageMinShort,
            ageHrShort: t.logs.ageHrShort,
          });
      ctx.fillStyle = '#44403c';
      ctx.font = `16px ${fontStack}`;
      ctx.fillText(ageLabel, margin + 765, y + 36);

      // GPS
      if (!includeLocation) {
        ctx.fillStyle = '#78716c';
        ctx.font = `15px ${fontStack}`;
        ctx.fillText(t.pdf.gpsOmitted, margin + 945, y + 36);
      } else if (log.location) {
        ctx.fillStyle = '#0c0a09';
        ctx.font = `15px ${fontStack}`;
        ctx.fillText(`${log.location.lat.toFixed(4)},`, margin + 945, y + 29);
        ctx.fillText(`${log.location.lng.toFixed(4)}`, margin + 945, y + 51);
      } else {
        ctx.fillStyle = '#78716c';
        ctx.font = `15px ${fontStack}`;
        ctx.fillText(t.pdf.gpsNone, margin + 945, y + 36);
      }

      y += rowH;
    });
  }

  // Disclaimer footer box near bottom of current page
  const footerTop = Math.max(y + 42, pageH - 200);
  ctx.fillStyle = '#fef2f2';
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 2;
  ctx.fillRect(margin, footerTop, contentW, 136);
  ctx.strokeRect(margin, footerTop, contentW, 136);

  ctx.fillStyle = '#991b1b';
  ctx.font = `bold 20px ${fontStack}`;
  ctx.fillText(t.pdf.disclaimerTitle, margin + 20, footerTop + 34);

  ctx.fillStyle = '#1c1917';
  ctx.font = `18px ${fontStack}`;
  const honestyLines = wrapCanvasText(ctx, t.honestyNote, contentW - 40);
  let ly = footerTop + 64;
  honestyLines.slice(0, 2).forEach((line) => {
    ctx.fillText(line, margin + 20, ly);
    ly += 25;
  });

  ctx.fillStyle = '#57534e';
  ctx.font = `15px ${fontStack}`;
  ctx.fillText(t.pdf.prototypeFooter, margin + 20, footerTop + 122);

  commitPage();
  return doc;
}

/**
 * Native jsPDF text rendering for English reports (crisp & selectable text).
 */
function buildEnglishPdf(
  weeklyLogs: BreakLog[],
  opts: PdfReportOptions,
): jsPDF {
  const { t, currentJobType, includeLocation } = opts;
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 36;
  const contentW = pageW - margin * 2;

  const totalMinutes = weeklyLogs.reduce((acc, log) => acc + Math.max(log.durationMinutes, 0), 0);
  const totalSeconds = weeklyLogs.reduce((acc, log) => acc + log.durationSeconds, 0);
  const totalRestLabel =
    totalSeconds > 0 && totalMinutes === 0 ? `${totalSeconds}s` : `${totalMinutes} ${t.logs.minUnit}`;
  const hasDemo = weeklyLogs.some((l) => l.isDemoData);

  // Header
  doc.setFillColor(185, 28, 28);
  doc.rect(0, 0, pageW, 74, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(t.pdf.title, margin, 34);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 237, 213);
  doc.text(t.pdf.subtitle, margin, 54);

  let y = 94;

  if (hasDemo) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    doc.rect(margin, y, contentW, 24, 'FD');
    doc.setTextColor(120, 53, 15);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(t.pdf.demoWarning, margin + 10, y + 15);
    y += 34;
  }

  // Summary cards
  const cardW = (contentW - 16) / 3;
  const stats = [
    { label: t.pdf.jobType, value: t.workRest.jobs[currentJobType] },
    { label: t.pdf.totalBreaks, value: String(weeklyLogs.length) },
    { label: t.pdf.totalDuration, value: totalRestLabel },
  ];
  stats.forEach((stat, idx) => {
    const x = margin + idx * (cardW + 8);
    doc.setFillColor(245, 245, 244);
    doc.setDrawColor(214, 211, 209);
    doc.rect(x, y, cardW, 44, 'FD');
    doc.setTextColor(87, 83, 78);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(stat.label, x + 8, y + 15);
    doc.setTextColor(12, 10, 9);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(stat.value, x + 8, y + 34);
  });

  y += 58;
  doc.setTextColor(87, 83, 78);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`${t.pdf.generatedAt}: ${formatDateTime(new Date().toISOString(), 'en')}`, margin, y);
  y += 14;

  const drawHeader = () => {
    doc.setFillColor(28, 25, 23);
    doc.rect(margin, y, contentW, 24, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text(t.pdf.colTime, margin + 6, y + 15);
    doc.text(t.pdf.colHeat, margin + 124, y + 15);
    doc.text(t.pdf.colJob, margin + 228, y + 15);
    doc.text(t.pdf.colDuration, margin + 306, y + 15);
    doc.text(t.pdf.colWeatherAge, margin + 362, y + 15);
    doc.text(t.pdf.colLocation, margin + 436, y + 15);
    y += 24;
  };

  drawHeader();

  if (weeklyLogs.length === 0) {
    doc.setTextColor(87, 83, 78);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(t.pdf.noBreaks, margin + 8, y + 26);
    y += 46;
  } else {
    weeklyLogs.forEach((log, idx) => {
      const rowH = 34;
      if (y + rowH > pageH - 110) {
        doc.addPage();
        y = margin;
        drawHeader();
      }
      doc.setFillColor(idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 250, idx % 2 === 0 ? 255 : 249);
      doc.setDrawColor(231, 229, 228);
      doc.rect(margin, y, contentW, rowH, 'FD');

      doc.setTextColor(12, 10, 9);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(formatDateTime(log.startTime, 'en'), margin + 6, y + 13);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(87, 83, 78);
      doc.setFontSize(7.2);
      const entry = log.source === 'voice' ? t.breakAction.sourceVoice : t.breakAction.sourceTap;
      doc.text(`${entry}${log.isDemoData ? ' [DEMO]' : ''}`, margin + 6, y + 25);

      // Risk color pill
      const rStyle = getRiskStyle(log.riskLevel);
      doc.setFillColor(rStyle.pillHex);
      doc.rect(margin + 124, y + 9, 44, 15, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.text(t.risk.levels[log.riskLevel].short.toUpperCase(), margin + 128, y + 19);

      doc.setTextColor(12, 10, 9);
      doc.setFontSize(8.2);
      doc.text(`${log.estimatedWbgtC.toFixed(1)} C`, margin + 174, y + 20);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.8);
      doc.text(t.workRest.jobs[log.jobType], margin + 228, y + 20);

      doc.setFont('helvetica', 'bold');
      doc.text(formatDuration(log, t.logs.minUnit), margin + 306, y + 20);

      const ageLabel = log.isDemoData
        ? 'DEMO'
        : formatWeatherAge(log.weatherAgeMinutes, {
            ageMinShort: t.logs.ageMinShort,
            ageHrShort: t.logs.ageHrShort,
          });
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(68, 64, 60);
      doc.text(ageLabel, margin + 362, y + 20);

      const gpsText = !includeLocation
        ? 'Omitted'
        : log.location
          ? `${log.location.lat.toFixed(4)}, ${log.location.lng.toFixed(4)}`
          : 'Not saved';
      doc.setFontSize(7.2);
      doc.text(gpsText, margin + 436, y + 20);

      y += rowH;
    });
  }

  // Footer disclaimer
  const footerY = Math.max(y + 24, pageH - 102);
  doc.setFillColor(254, 242, 242);
  doc.setDrawColor(220, 38, 38);
  doc.rect(margin, footerY, contentW, 70, 'FD');

  doc.setTextColor(153, 27, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(t.pdf.disclaimerTitle, margin + 10, footerY + 17);

  doc.setTextColor(28, 25, 23);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const wrapped = doc.splitTextToSize(t.honestyNote, contentW - 20);
  doc.text(wrapped, margin + 10, footerY + 32);

  doc.setTextColor(87, 83, 78);
  doc.setFontSize(7.5);
  doc.text(t.pdf.prototypeFooter, margin + 10, footerY + 59);

  return doc;
}

export function generateWeeklyPdf(opts: PdfReportOptions): GeneratedPdf {
  const weeklyLogs = getLast7DaysLogs(opts.logs);
  const doc = opts.lang === 'hi' ? buildHindiPdf(weeklyLogs, opts) : buildEnglishPdf(weeklyLogs, opts);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `heatshield-weekly-report-${dateStamp}.pdf`;
  return {
    blob: doc.output('blob'),
    filename,
  };
}

export function downloadPdfBlob(pdf: GeneratedPdf): void {
  const url = URL.createObjectURL(pdf.blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = pdf.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
