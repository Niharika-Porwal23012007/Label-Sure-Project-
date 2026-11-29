import { jsPDF } from 'jspdf';
import { CATEGORY_LABELS } from '../shared/rules';
import type { AnalysisRecord } from '../shared/types';

export function downloadCompliancePdf(analysis: AnalysisRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 40;
  const maxWidth = pageWidth - margin * 2;
  let y = 44;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 44) {
      doc.addPage();
      y = 44;
    }
  };

  // Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 68, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('LabelSure — Packaged Commodity Compliance Screening Report', margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Analysis ID: ${analysis.analysisId}  |  Rule-Set Version: ${analysis.ruleSetVersionId}  |  Generated: ${new Date(analysis.createdAt).toLocaleString()}`,
    margin,
    50
  );

  y = 88;

  // Screening-only disclaimer (BR-06, SRS 11.1)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, maxWidth, 38, 'FD');
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('SCREENING-ONLY DISCLAIMER:', margin + 10, y + 14);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'This automated report is a compliance screening aid under LMPC Rules, 2011. It does not constitute official legal certification, enforcement adjudication, or a penalty notice. Unverified items require human inspection.',
    margin + 10,
    y + 26,
    { maxWidth: maxWidth - 20 }
  );

  y += 54;

  // Product & Overall Summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Inspection Summary', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const summaryLines = [
    `Product Name: ${analysis.productContext.productNameHint || 'Not specified'}`,
    `Category: ${CATEGORY_LABELS[analysis.productContext.category]}  |  Origin: ${analysis.productContext.origin.toUpperCase()}  |  Submitted Sides: ${analysis.images.length}`,
    `Overall Screening Status: ${analysis.overallStatus}  (Pass: ${analysis.summaryCounts.pass} · Fail: ${analysis.summaryCounts.fail} · Warning: ${analysis.summaryCounts.warning} · Unverified: ${analysis.summaryCounts.unverified})`,
  ];
  for (const line of summaryLines) {
    doc.text(line, margin, y);
    y += 14;
  }

  y += 10;

  // Rule-wise Findings
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Rule-Wise Findings & Explainability Trace', margin, y);
  y += 16;

  for (const r of analysis.ruleResults) {
    const effectiveStatus = r.humanReview ? r.humanReview.decision : r.status;
    ensureSpace(88);

    doc.setDrawColor(226, 232, 240);
    doc.setFillColor(255, 255, 255);
    doc.rect(margin, y, maxWidth, 76, 'FD');

    // Status color indicator text
    if (effectiveStatus === 'PASS') doc.setTextColor(21, 128, 61);
    else if (effectiveStatus === 'FAIL') doc.setTextColor(185, 28, 28);
    else if (effectiveStatus === 'WARNING') doc.setTextColor(180, 83, 9);
    else doc.setTextColor(67, 56, 202);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(`[${effectiveStatus}] ${r.ruleId} — ${r.title}`, margin + 8, y + 14);

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const confStr = r.confidence !== null ? `${Math.round(r.confidence * 100)}%` : 'N/A';
    doc.text(
      `Citation: ${r.legalReference}  |  Confidence: ${confStr}  |  Evidence: ${r.evidenceSide ? `${r.evidenceSide.toUpperCase()} (${r.evidenceImageId})` : 'Unavailable'}`,
      margin + 8,
      y + 27,
      { maxWidth: maxWidth - 16 }
    );
    doc.setTextColor(15, 23, 42);
    doc.text(`Detected: ${r.detected}`, margin + 8, y + 40, { maxWidth: maxWidth - 16 });
    doc.setTextColor(51, 65, 85);
    doc.text(`Rationale: ${r.rationale}`, margin + 8, y + 53, { maxWidth: maxWidth - 16 });
    if (r.correctiveSuggestion && effectiveStatus !== 'PASS') {
      doc.setTextColor(185, 28, 28);
      doc.text(`Action: ${r.correctiveSuggestion}`, margin + 8, y + 66, { maxWidth: maxWidth - 16 });
    } else if (r.humanReview) {
      doc.setTextColor(21, 128, 61);
      doc.text(
        `Human Review (${r.humanReview.reviewedBy}): ${r.humanReview.decision} — ${r.humanReview.note}`,
        margin + 8,
        y + 66,
        { maxWidth: maxWidth - 16 }
      );
    }

    y += 84;
  }

  // QR Cross-Verification Section
  if (analysis.qrVerification.available) {
    ensureSpace(80);
    y += 8;
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('QR / Digital Label Cross-Verification (Supporting Evidence)', margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    for (const cmp of analysis.qrVerification.comparisons) {
      ensureSpace(18);
      doc.text(
        `• ${cmp.field}: [${cmp.matchStatus}] Printed="${cmp.printedValue ?? 'N/A'}" vs Digital="${cmp.digitalValue ?? 'N/A'}" — ${cmp.note}`,
        margin + 6,
        y,
        { maxWidth: maxWidth - 12 }
      );
      y += 14;
    }
  }

  doc.save(`LabelSure-Report-${analysis.analysisId}.pdf`);
}

export function downloadJsonReport(analysis: AnalysisRecord): void {
  const exportPayload = {
    schema: 'labelsure-compliance-report-v1',
    disclaimer:
      'Screening aid only under Legal Metrology (Packaged Commodities) Rules, 2011; not an official legal certification or penalty notice.',
    analysisId: analysis.analysisId,
    createdAt: analysis.createdAt,
    ruleSetVersionId: analysis.ruleSetVersionId,
    productContext: analysis.productContext,
    overallStatus: analysis.overallStatus,
    summaryCounts: analysis.summaryCounts,
    extractedFields: analysis.extractedFields,
    ruleResults: analysis.ruleResults,
    qrVerification: analysis.qrVerification,
  };

  const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `LabelSure-Report-${analysis.analysisId}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
