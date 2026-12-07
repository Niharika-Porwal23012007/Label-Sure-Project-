import { jsPDF } from 'jspdf';
import { aggregateOverallStatus, sanitizeDetectedEvidence } from '../shared/complianceEngine';
import { getEnrichedAnalysisInsights } from '../shared/productIntelligence';
import { CATEGORY_LABELS } from '../shared/rules';
import type { AnalysisRecord, EnforcementActionRecord } from '../shared/types';

export function downloadCompliancePdf(analysis: AnalysisRecord): void {
  const insights = getEnrichedAnalysisInsights(analysis);
  const effectiveCounts =
    analysis.ruleResults.length > 0
      ? aggregateOverallStatus(analysis.ruleResults).summaryCounts
      : analysis.summaryCounts;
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
    `Overall Screening Status: ${analysis.overallStatus}  (Pass: ${effectiveCounts.pass} · Fail: ${effectiveCounts.fail} · Warning: ${effectiveCounts.warning} · Unverified: ${effectiveCounts.unverified})`,
    `Nutrition / Health Score: ${
      insights.nutritionProfile.available
        ? `${insights.nutritionProfile.healthScore}/100 (Nutri-Score ${insights.nutritionProfile.nutriGrade}, Energy ${insights.nutritionProfile.caloriesKcal ?? 'N/A'} kcal, Sugar ${insights.nutritionProfile.sugarG ?? 'N/A'}g, Sodium ${insights.nutritionProfile.sodiumMg ?? 'N/A'}mg)`
        : 'N/A — Non-Food Commodity'
    }`,
    `FSSAI Originality: ${
      insights.fssaiVerification.applicable === false
        ? 'N/A — Non-Food Commodity'
        : insights.fssaiVerification.authorityNote
    }`,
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
    doc.text(`Detected: ${sanitizeDetectedEvidence(r.detected)}`, margin + 8, y + 40, { maxWidth: maxWidth - 16 });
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

export function downloadVendorCertificatePdf(analysis: AnalysisRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  const certId = `VEND-CERT-${analysis.analysisId.replace(/^ANA-/, '')}`;

  // Emerald header
  doc.setFillColor(6, 78, 59);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('MSME Pre-Market Vendor Compliance Certificate', margin, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Certificate No: ${certId}  |  Screening ID: ${analysis.analysisId}  |  Rule-Set: ${analysis.ruleSetVersionId}`,
    margin,
    56
  );

  let y = 112;
  doc.setDrawColor(16, 185, 129);
  doc.setFillColor(236, 253, 245);
  doc.rect(margin, y, maxWidth, 72, 'FD');
  doc.setTextColor(6, 78, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('ATTESTATION OF PRE-MARKET ARTWORK READINESS (PASS)', margin + 14, y + 24);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `All ${analysis.ruleResults.length} evaluated statutory declarations under the Legal Metrology (Packaged Commodities) Rules, 2011 passed automated pre-market screening for commercial distributor onboarding.`,
    margin + 14,
    y + 42,
    { maxWidth: maxWidth - 28 }
  );

  y += 96;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Certified SKU & Packaging Declarations', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const details = [
    `Commodity Name: ${analysis.productContext.productNameHint || 'Packaged Commodity'}`,
    `Category: ${CATEGORY_LABELS[analysis.productContext.category]}`,
    `Origin: ${analysis.productContext.origin.toUpperCase()}`,
    `Inspection Date: ${new Date(analysis.createdAt).toLocaleString()}`,
    `QR Cross-Verification: ${analysis.qrVerification.available ? `${analysis.qrVerification.source} Verified` : 'Physical Print Audited'}`,
  ];
  for (const row of details) {
    doc.text(`• ${row}`, margin, y);
    y += 18;
  }

  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Extracted Mandatory Declarations', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  for (const field of analysis.extractedFields) {
    if (!field.rawValue) continue;
    const lines = doc.splitTextToSize(`${field.label}: ${field.rawValue}`, maxWidth);
    doc.text(lines, margin, y);
    y += lines.length * 13 + 3;
  }

  y += 20;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 16;
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Generated by LabelSure MSME QA Studio for B2B vendor & retail marketplace onboarding. Retain alongside print cylinder proofs.',
    margin,
    y,
    { maxWidth }
  );

  doc.save(`LabelSure-Vendor-Certificate-${analysis.analysisId}.pdf`);
}

export function downloadEnforcementNoticePdf(
  analysis: AnalysisRecord,
  action: EnforcementActionRecord
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 42;
  const maxWidth = pageWidth - margin * 2;

  const titleMap: Record<EnforcementActionRecord['actionType'], string> = {
    show_cause_notice: 'LEGAL METROLOGY SHOW-CAUSE NOTICE',
    seizure_memo: 'PRE-PACKAGED COMMODITY SEIZURE MEMO',
    compounding_order: 'STATUTORY COMPOUNDING ORDER',
  };

  doc.setFillColor(127, 29, 29);
  doc.rect(0, 0, pageWidth, 78, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text(titleMap[action.actionType], margin, 32);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Instrument ID: ${action.actionId}  |  Statutory Authority: ${action.statutorySection}  |  Analysis: ${analysis.analysisId}`,
    margin,
    54
  );

  let y = 104;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Premises & Issuing Officer Details', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const lines = [
    `Retailer / Premises: ${action.retailerName}`,
    `Premises GSTIN: ${action.retailerGstin || 'Not Provided'}`,
    `Premises Address: ${action.premisesAddress}`,
    `Geo-Coordinates & Timestamp: ${
      action.lat !== null && action.lng !== null
        ? `${action.lat.toFixed(4)}°N, ${action.lng.toFixed(4)}°E (${action.locationLabel})`
        : action.locationLabel || 'Recorded on file'
    }  |  ${new Date(action.issuedAt).toLocaleString()}`,
    `Issuing Officer: ${action.officerName} (Gazette / Inspector ID: ${action.officerId})`,
    `Jurisdiction Circle: ${action.jurisdiction}`,
    `Commodity Inspected: ${analysis.productContext.productNameHint || analysis.analysisId} (${CATEGORY_LABELS[analysis.productContext.category]})`,
  ];
  if (action.seizedQuantity) {
    lines.push(`Seized / Detained Stock: ${action.seizedQuantity}`);
  }
  if (action.compoundingFeeInr !== null && action.compoundingFeeInr !== undefined) {
    lines.push(`Compounding Sum Assessed: INR ${action.compoundingFeeInr.toFixed(2)}`);
  }

  for (const l of lines) {
    const wrapped = doc.splitTextToSize(l, maxWidth);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 14 + 2;
  }

  y += 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Contravention Summary & Statutory Remarks', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const remarksSplit = doc.splitTextToSize(action.notes, maxWidth);
  doc.text(remarksSplit, margin, y);
  y += remarksSplit.length * 14 + 14;

  const flagged = analysis.ruleResults.filter((r) => {
    const eff = r.humanReview ? r.humanReview.decision : r.status;
    return eff === 'FAIL' || eff === 'UNVERIFIED';
  });
  if (flagged.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.text('Cited Statutory Breaches:', margin, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const r of flagged) {
      const ruleText = doc.splitTextToSize(
        `• [${r.ruleId}] ${r.legalReference}: ${r.detected}`,
        maxWidth
      );
      doc.text(ruleText, margin, y);
      y += ruleText.length * 13 + 3;
    }
  }

  doc.save(`LabelSure-${action.actionType}-${action.actionId}.pdf`);
}

export function downloadJsonReport(analysis: AnalysisRecord): void {
  const insights = getEnrichedAnalysisInsights(analysis);
  const effectiveCounts =
    analysis.ruleResults.length > 0
      ? aggregateOverallStatus(analysis.ruleResults).summaryCounts
      : analysis.summaryCounts;

  const exportPayload = {
    schema: 'labelsure-compliance-report-v1',
    disclaimer:
      'Screening aid only under Legal Metrology (Packaged Commodities) Rules, 2011; not an official legal certification or penalty notice.',
    analysisId: analysis.analysisId,
    createdAt: analysis.createdAt,
    ruleSetVersionId: analysis.ruleSetVersionId,
    productContext: analysis.productContext,
    overallStatus: analysis.overallStatus,
    summaryCounts: effectiveCounts,
    nutritionProfile: insights.nutritionProfile,
    fssaiVerification: insights.fssaiVerification,
    textLegibility: insights.textLegibility,
    companyStandardMatch: insights.companyStandardMatch,
    publicNotices: insights.publicNotices,
    extractedFields: analysis.extractedFields,
    ruleResults: analysis.ruleResults,
    qrVerification: analysis.qrVerification,
    enforcementActions: analysis.enforcementActions ?? [],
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
