import { jsPDF } from 'jspdf';
import { getEnrichedAnalysisInsights } from '../shared/productIntelligence';
import { CATEGORY_LABELS } from '../shared/rules';
import type { AnalysisRecord } from '../shared/types';

export function downloadCompliancePdf(analysis: AnalysisRecord): void {
  const insights = getEnrichedAnalysisInsights(analysis);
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

  // Screening-only disclaimer
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, maxWidth, 38, 'FD');
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('SCREENING-ONLY DISCLAIMER:', margin + 10, y + 14);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'This automated report is a compliance screening aid under LMPC Rules, 2011 and FSSAI / FSSL Regulations. It does not constitute official legal certification or a penalty notice.',
    margin + 10,
    y + 26,
    { maxWidth: maxWidth - 20 }
  );

  y += 54;

  // Product & Intelligence Summary
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Inspection & Product Intelligence Summary', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const summaryLines = [
    `Product Name: ${analysis.productContext.productNameHint || 'Not specified'}`,
    `Category: ${CATEGORY_LABELS[analysis.productContext.category]}  |  Origin: ${analysis.productContext.origin.toUpperCase()}  |  Submitted Sides: ${analysis.images.length}`,
    `Overall Screening Status: ${analysis.overallStatus}  (Pass: ${analysis.summaryCounts.pass} · Fail: ${analysis.summaryCounts.fail} · Warning: ${analysis.summaryCounts.warning} · Unverified: ${analysis.summaryCounts.unverified})`,
    `Nutrition / Health Score: ${
      insights.nutritionProfile.available
        ? `${insights.nutritionProfile.healthScore}/100 (Nutri-Score ${insights.nutritionProfile.nutriGrade}, Energy ${insights.nutritionProfile.caloriesKcal ?? 'N/A'} kcal, Sugar ${insights.nutritionProfile.sugarG ?? 'N/A'}g, Sodium ${insights.nutritionProfile.sodiumMg ?? 'N/A'}mg)`
        : 'Non-food product'
    }`,
    `FSSAI Originality: ${insights.fssaiVerification.authorityNote}`,
    `Text Size (LMPC Rule 8): ${insights.textLegibility.note}`,
    `Company Standard Match: ${insights.companyStandardMatch.summary}`,
  ];
  for (const line of summaryLines) {
    const split = doc.splitTextToSize(line, maxWidth);
    ensureSpace(split.length * 13 + 4);
    doc.text(split, margin, y);
    y += split.length * 13;
  }

  y += 10;

  // Rule-wise Findings
  ensureSpace(40);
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
  const insights = getEnrichedAnalysisInsights(analysis);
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
    nutritionProfile: insights.nutritionProfile,
    fssaiVerification: insights.fssaiVerification,
    textLegibility: insights.textLegibility,
    companyStandardMatch: insights.companyStandardMatch,
    publicNotices: insights.publicNotices,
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
