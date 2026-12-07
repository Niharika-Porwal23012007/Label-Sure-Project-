import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { extractPackageImagesWithGemini } from './src/server/geminiExtractor';
import {
  findDatasetProductByCode,
  getDatasetSummary,
  loadDatasetCatalog,
  searchDatasetProducts,
  validateOffImageProxyUrl,
} from './src/server/datasetCatalog';
import { getActiveRuleSet, mutateStore, readStore, writeStore } from './src/server/store';
import {
  aggregateOverallStatus,
  crossVerifyQrData,
  evaluateCompliance,
} from './src/shared/complianceEngine';
import {
  findNearestIndianCity,
  INDIAN_CITY_PRESETS,
  presetToGeoLocation,
} from './src/shared/geoPresets';
import { getEnrichedAnalysisInsights } from './src/shared/productIntelligence';
import {
  computeComplaintSeverity,
  generateNotificationsForAnalysis,
  generateNotificationsForComplaint,
} from './src/shared/monitoringEngine';
import {
  canRolePerform,
  filterAnalysesForRole,
  parseValidUserRole,
} from './src/shared/rolePermissions';
import { validateGovtVerificationInput } from './src/shared/authTypes';
import type {
  AnalysisRecord,
  ComplaintIssueType,
  ComplaintStatus,
  ComplianceStatus,
  ConsumerComplaint,
  EnforcementActionRecord,
  EnforcementActionType,
  GeoLocation,
  ImageAsset,
  InspectorVerificationRecord,
  PackageOrigin,
  PackageSideLabel,
  ProductCategory,
  ProductContext,
  RuleDefinition,
  RuleSetVersion,
  UserRole,
} from './src/shared/types';
import {
  MAX_IMAGE_SIZE_BYTES,
  validateImageBuffer,
  validateRuleConfiguration,
} from './src/shared/validation';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 6,
  },
});

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

function resolveRequestRole(req: express.Request): UserRole | null {
  const headerRole = parseValidUserRole(
    Array.isArray(req.headers['x-user-role'])
      ? req.headers['x-user-role'][0]
      : req.headers['x-user-role']
  );
  if (headerRole) return headerRole;

  const bodyRole =
    req.body && typeof req.body === 'object'
      ? parseValidUserRole((req.body as Record<string, unknown>).role)
      : null;
  if (bodyRole) return bodyRole;

  return parseValidUserRole(req.query.role);
}

function denyRoleAction(
  res: express.Response,
  role: UserRole | null,
  action: string,
  target: string,
  message: string
): void {
  const store = readStore();
  store.auditEvents.unshift({
    eventId: createId('EVT'),
    timestamp: new Date().toISOString(),
    actor: role ? `Role:${role}` : 'Unauthenticated Request',
    role: role ?? 'public',
    action,
    target,
    outcome: 'denied',
    details: message,
  });
  writeStore(store);
  res.status(403).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'labelsure-api' });
  });

  app.get('/api/geo/reverse', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    const nearest = findNearestIndianCity(lat, lng);
    let resolved: GeoLocation = {
      city: nearest.city,
      state: nearest.state,
      district: nearest.district,
      lat,
      lng,
      source: 'gps',
    };

    try {
      const nominatimUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        String(lat)
      )}&lon=${encodeURIComponent(String(lng))}&zoom=16&addressdetails=1`;
      const upstream = await fetch(nominatimUrl, {
        signal: AbortSignal.timeout(4000),
        headers: {
          'User-Agent': 'LabelSureCompliancePortal/1.0',
          'Accept-Language': 'en',
        },
      });
      if (upstream.ok) {
        const data = (await upstream.json()) as {
          address?: {
            suburb?: string;
            neighbourhood?: string;
            road?: string;
            city?: string;
            town?: string;
            village?: string;
            state_district?: string;
            county?: string;
            state?: string;
          };
        };
        const addr = data.address;
        if (addr) {
          const city = addr.city || addr.town || addr.village || nearest.city;
          const state = addr.state || nearest.state;
          const district = addr.state_district || addr.county || nearest.district;
          const locality = addr.suburb || addr.neighbourhood || addr.road || undefined;
          resolved = {
            city,
            state,
            district,
            locality,
            lat,
            lng,
            source: 'gps',
          };
        }
      }
    } catch {
      // Fallback gracefully to nearest Indian city preset
    }

    res.json({ location: resolved });
  });

  // List persisted analyses (most recent first, scoped for MSME self-audits)
  app.get('/api/analyses', (req, res) => {
    const role = resolveRequestRole(req);
    const catalog = loadDatasetCatalog();
    const store = readStore();
    const sorted = [...store.analyses]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((a) => ({
        ...a,
        ...getEnrichedAnalysisInsights(a, catalog),
      }));
    const scoped = role ? filterAnalysesForRole(sorted, role) : sorted;
    res.json({ analyses: scoped });
  });

  // Get a single analysis by ID
  app.get('/api/analyses/:id', (req, res) => {
    const role = resolveRequestRole(req);
    const catalog = loadDatasetCatalog();
    const store = readStore();
    const found = store.analyses.find((a) => a.analysisId === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Analysis record not found.' });
      return;
    }
    if (role === 'manufacturer' && found.role !== 'manufacturer') {
      res.status(403).json({ error: 'MSME accounts can only access their own pre-market audit reports.' });
      return;
    }
    res.json({
      analysis: {
        ...found,
        ...getEnrichedAnalysisInsights(found, catalog),
      },
    });
  });

  // Delete an analysis (Admin / Maintainer retention control only)
  app.delete('/api/analyses/:id', (req, res) => {
    const role = resolveRequestRole(req);
    if (!role || !canRolePerform(role, 'delete_analysis')) {
      denyRoleAction(
        res,
        role,
        'ANALYSIS_DELETE_DENIED',
        req.params.id,
        'Only Central Standards Administrators can delete audit registry records.'
      );
      return;
    }

    const store = readStore();
    const idx = store.analyses.findIndex((a) => a.analysisId === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Analysis record not found.' });
      return;
    }
    const [removed] = store.analyses.splice(idx, 1);
    store.auditEvents.unshift({
      eventId: createId('EVT'),
      timestamp: new Date().toISOString(),
      actor: 'Central Standards Administrator',
      role,
      action: 'ANALYSIS_DELETED',
      target: removed.analysisId,
      outcome: 'success',
      details: `Removed inspection record for "${removed.productContext.productNameHint || removed.analysisId}".`,
    });
    writeStore(store);
    res.json({ deleted: true });
  });

  // Create & execute a new package label compliance analysis
  app.post('/api/analyses', (req, res) => {
    upload.array('images', 6)(req, res, async (uploadErr) => {
      try {
        if (uploadErr) {
          if (uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE') {
            res.status(400).json({
              error: `One or more images exceed the maximum upload limit of ${Math.round(MAX_IMAGE_SIZE_BYTES / (1024 * 1024))} MB.`,
            });
            return;
          }
          res.status(400).json({ error: uploadErr.message || 'Image upload failed validation.' });
          return;
        }

        const files = (req.files as Express.Multer.File[]) || [];
        if (files.length === 0) {
          res.status(400).json({
            error: 'At least one valid package image (PNG, JPEG, or WEBP) is required before running compliance checks.',
          });
          return;
        }

        // Parse metadata & per-side labels
        let sides: PackageSideLabel[] = [];
        let decodedQrs: Array<string | null> = [];
        try {
          sides = req.body.sides ? JSON.parse(req.body.sides) : [];
          decodedQrs = req.body.decodedQrs ? JSON.parse(req.body.decodedQrs) : [];
        } catch {
          sides = [];
          decodedQrs = [];
        }

        const resolvedRole = resolveRequestRole(req) ?? 'inspector';
        if (!canRolePerform(resolvedRole, 'run_inspection')) {
          denyRoleAction(
            res,
            resolvedRole,
            'ANALYSIS_RUN_DENIED',
            'new-inspection',
            'Only Legal Metrology Inspectors and MSME Packaging QA Leads can execute compliance screenings.'
          );
          return;
        }
        const role: UserRole = resolvedRole;

        let parsedLocation: GeoLocation | undefined;
        if (req.body.location) {
          try {
            const rawLoc =
              typeof req.body.location === 'string'
                ? JSON.parse(req.body.location)
                : req.body.location;
            if (
              rawLoc &&
              typeof rawLoc.city === 'string' &&
              typeof rawLoc.state === 'string' &&
              Number.isFinite(Number(rawLoc.lat)) &&
              Number.isFinite(Number(rawLoc.lng))
            ) {
              parsedLocation = {
                city: rawLoc.city.trim(),
                state: rawLoc.state.trim(),
                district: typeof rawLoc.district === 'string' ? rawLoc.district.trim() : undefined,
                lat: Number(rawLoc.lat),
                lng: Number(rawLoc.lng),
                source: rawLoc.source === 'gps' ? 'gps' : rawLoc.source === 'manual' ? 'manual' : 'city_preset',
              };
            }
          } catch {
            parsedLocation = undefined;
          }
        }

        const productContext: ProductContext = {
          productNameHint: String(req.body.productNameHint || '').trim(),
          category: (req.body.category as ProductCategory) || 'packaged_food',
          origin: (req.body.origin as PackageOrigin) === 'imported' ? 'imported' : 'domestic',
          isWholesale: req.body.isWholesale === 'true',
          digitalQrInput: req.body.digitalQrInput ? String(req.body.digitalQrInput).trim() : undefined,
          location: parsedLocation,
        };

        // Validate every file magic-byte signature & size (VAL-01, VAL-02, VAL-03, SEC-02)
        const validatedAssets: Array<{
          imageId: string;
          side: PackageSideLabel;
          filename: string;
          mimeType: string;
          sizeBytes: number;
          base64Data: string;
          dataUrl: string;
          qrPayloadDecoded: string | null;
        }> = [];

        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          const validation = validateImageBuffer(file.buffer, file.mimetype, file.size);
          if (!validation.valid || !validation.detectedMime) {
            res.status(400).json({ error: validation.error || 'Unsupported or unreadable image.' });
            return;
          }
          const base64Data = file.buffer.toString('base64');
          const side: PackageSideLabel = sides[i] || (i === 0 ? 'front' : 'back');
          validatedAssets.push({
            imageId: `IMG-${i + 1}`,
            side,
            filename: file.originalname || `package-${side}.png`,
            mimeType: validation.detectedMime,
            sizeBytes: file.size,
            base64Data,
            dataUrl: `data:${validation.detectedMime};base64,${base64Data}`,
            qrPayloadDecoded: decodedQrs[i] || null,
          });
        }

        const store = readStore();
        const activeRuleSet = getActiveRuleSet(store);
        if (!activeRuleSet || activeRuleSet.rules.filter((r) => r.status === 'active').length === 0) {
          // ERR-05: Rule repository unavailable / no active set (use 409 so Nginx does not intercept 503 with warmup.html)
          res.status(409).json({
            error: 'No active regulatory rule set is published. Checks could not run.',
          });
          return;
        }

        const analysisId = createId('ANA');
        const createdAt = new Date().toISOString();
        const actorName =
          role === 'manufacturer' ? 'MSME Self-Check User' : 'Legal Metrology Inspector';
        const initialImages: ImageAsset[] = validatedAssets.map((a) => ({
          imageId: a.imageId,
          side: a.side,
          filename: a.filename,
          mediaType: a.mimeType,
          sizeBytes: a.sizeBytes,
          dataUrl: a.dataUrl,
          rawOcrText: '',
          detectedLanguages: [],
          overallImageConfidence: 0,
          qrPayloadDecoded: a.qrPayloadDecoded,
        }));

        const initialRecord: AnalysisRecord = {
          analysisId,
          createdAt,
          createdBy: actorName,
          role,
          processingStatus: 'processing',
          errorMessage: null,
          productContext,
          ruleSetVersionId: activeRuleSet.versionId,
          images: initialImages,
          extractedFields: [],
          ruleResults: [],
          qrVerification: {
            available: false,
            source: 'none',
            rawPayload: null,
            parsedDigitalData: null,
            comparisons: [],
          },
          overallStatus: 'UNVERIFIED',
          summaryCounts: { pass: 0, fail: 0, warning: 0, unverified: 0, total: 0 },
        };

        mutateStore((latest) => {
          latest.analyses.unshift(initialRecord);
        });

        const runPipeline = async (): Promise<AnalysisRecord> => {
          try {
            // Stage 1: AI / Multilingual OCR Perception Layer
            const extraction = await extractPackageImagesWithGemini(
              validatedAssets.map((a) => ({
                imageId: a.imageId,
                side: a.side,
                mimeType: a.mimeType,
                base64Data: a.base64Data,
              })),
              productContext
            );

            const images: ImageAsset[] = validatedAssets.map((a) => {
              const ocr = extraction.perImageOcr.find((o) => o.imageId === a.imageId);
              return {
                imageId: a.imageId,
                side: a.side,
                filename: a.filename,
                mediaType: a.mimeType,
                sizeBytes: a.sizeBytes,
                dataUrl: a.dataUrl,
                rawOcrText: ocr?.rawOcrText ?? '',
                detectedLanguages: ocr?.detectedLanguages ?? ['en'],
                overallImageConfidence: ocr?.overallImageConfidence ?? 0,
                qrPayloadDecoded: a.qrPayloadDecoded || ocr?.ocrDetectedQrText || null,
              };
            });

            // Stage 2: Deterministic Compliance Evaluation Engine
            const ruleResults = evaluateCompliance(
              activeRuleSet.rules,
              extraction.mergedFields,
              productContext,
              images.length
            );

            // Stage 3: Optional QR / Digital Cross-Verification (Supporting Evidence)
            const clientQr = images.find((i) => i.qrPayloadDecoded)?.qrPayloadDecoded ?? null;
            const ocrQr =
              extraction.perImageOcr.find((o) => o.ocrDetectedQrText)?.ocrDetectedQrText ?? null;
            const chosenQr = productContext.digitalQrInput || clientQr || ocrQr || null;
            const qrSource = productContext.digitalQrInput
              ? 'manual_input'
              : clientQr
                ? 'qr_decoded'
                : ocrQr
                  ? 'ocr_detected'
                  : 'none';

            const qrVerification = crossVerifyQrData(
              extraction.mergedFields,
              chosenQr,
              qrSource
            );

            // Stage 4: Overall Status Aggregation & Enriched Product Intelligence
            const { overallStatus, summaryCounts } = aggregateOverallStatus(ruleResults);
            const catalog = loadDatasetCatalog();

            const baseCompleted: AnalysisRecord = {
              analysisId,
              createdAt,
              createdBy: actorName,
              role,
              processingStatus: 'completed',
              errorMessage: null,
              productContext,
              ruleSetVersionId: activeRuleSet.versionId,
              images,
              extractedFields: extraction.mergedFields,
              ruleResults,
              qrVerification,
              overallStatus,
              summaryCounts,
            };

            const completedRecord: AnalysisRecord = {
              ...baseCompleted,
              ...getEnrichedAnalysisInsights(baseCompleted, catalog),
            };

            mutateStore((latest) => {
              const newNotifications = generateNotificationsForAnalysis(
                completedRecord,
                latest.analyses.filter((a) => a.analysisId !== analysisId),
                createId
              );
              if (newNotifications.length > 0) {
                latest.notifications.unshift(...newNotifications);
              }
              const idx = latest.analyses.findIndex((a) => a.analysisId === analysisId);
              if (idx >= 0) {
                latest.analyses[idx] = completedRecord;
              } else {
                latest.analyses.unshift(completedRecord);
              }
              latest.auditEvents.unshift({
                eventId: createId('EVT'),
                timestamp: new Date().toISOString(),
                actor: completedRecord.createdBy,
                role,
                action: 'ANALYSIS_COMPLETED',
                target: analysisId,
                outcome: 'success',
                details: `Completed screening for ${productContext.category} under ${activeRuleSet.versionId} -> Overall: ${overallStatus}.`,
              });
            });

            return completedRecord;
          } catch (err) {
            const message = err instanceof Error ? err.message : 'OCR processing failed.';
            // FR-022 / ERR-02: Failed pipeline is explicitly marked failed, never compliant
            const failedRecord: AnalysisRecord = {
              analysisId,
              createdAt,
              createdBy: actorName,
              role,
              processingStatus: 'failed',
              errorMessage: message,
              productContext,
              ruleSetVersionId: activeRuleSet.versionId,
              images: initialImages,
              extractedFields: [],
              ruleResults: [],
              qrVerification: {
                available: false,
                source: 'none',
                rawPayload: null,
                parsedDigitalData: null,
                comparisons: [],
              },
              overallStatus: 'UNVERIFIED',
              summaryCounts: { pass: 0, fail: 0, warning: 0, unverified: 0, total: 0 },
            };

            mutateStore((latest) => {
              const idx = latest.analyses.findIndex((a) => a.analysisId === analysisId);
              if (idx >= 0) {
                latest.analyses[idx] = failedRecord;
              } else {
                latest.analyses.unshift(failedRecord);
              }
              latest.auditEvents.unshift({
                eventId: createId('EVT'),
                timestamp: new Date().toISOString(),
                actor: failedRecord.createdBy,
                role,
                action: 'ANALYSIS_FAILED',
                target: analysisId,
                outcome: 'error',
                details: message,
              });
            });

            return failedRecord;
          }
        };

        if (req.query.sync === 'true') {
          const finalRecord = await runPipeline();
          if (finalRecord.processingStatus === 'failed') {
            res.status(500).json({ error: finalRecord.errorMessage, analysis: finalRecord });
            return;
          }
          res.status(201).json({ analysis: finalRecord });
          return;
        }

        // Return 202 Accepted immediately so reverse proxies never drop long-running OCR sockets
        res.status(202).json({ analysis: initialRecord });
        void runPipeline();
      } catch (outerErr) {
        if (!res.headersSent) {
          const message =
            outerErr instanceof Error ? outerErr.message : 'Unexpected server error during compliance check.';
          res.status(500).json({ error: message });
        }
      }
    });
  });

  // Human-in-the-loop review override for UNVERIFIED or WARNING items (Inspector only — BR-07)
  app.post('/api/analyses/:id/review', (req, res) => {
    const role = resolveRequestRole(req);
    if (!role || !canRolePerform(role, 'adjudicate_review')) {
      denyRoleAction(
        res,
        role,
        'HUMAN_REVIEW_DENIED',
        req.params.id,
        'Only Legal Metrology Inspectors can adjudicate flagged compliance rules.'
      );
      return;
    }

    const { resultId, decision, note, actor } = req.body as {
      resultId: string;
      decision: ComplianceStatus;
      note: string;
      actor?: string;
    };

    if (!resultId || !['PASS', 'FAIL', 'WARNING', 'UNVERIFIED'].includes(decision)) {
      res.status(400).json({ error: 'Valid resultId and compliance decision are required.' });
      return;
    }

    const store = readStore();
    const analysis = store.analyses.find((a) => a.analysisId === req.params.id);
    if (!analysis) {
      res.status(404).json({ error: 'Analysis record not found.' });
      return;
    }

    const ruleRes = analysis.ruleResults.find((r) => r.resultId === resultId);
    if (!ruleRes) {
      res.status(404).json({ error: 'Rule result not found.' });
      return;
    }

    ruleRes.humanReview = {
      reviewedBy: actor || 'Legal Metrology Inspector',
      reviewedAt: new Date().toISOString(),
      decision,
      note: (note || '').trim() || 'Confirmed via visual label inspection.',
    };
    ruleRes.needsHumanReview = decision === 'UNVERIFIED';

    const agg = aggregateOverallStatus(analysis.ruleResults);
    analysis.overallStatus = agg.overallStatus;
    analysis.summaryCounts = agg.summaryCounts;

    store.auditEvents.unshift({
      eventId: createId('EVT'),
      timestamp: new Date().toISOString(),
      actor: ruleRes.humanReview.reviewedBy,
      role: 'inspector',
      action: 'HUMAN_REVIEW_RECORDED',
      target: `${analysis.analysisId}:${ruleRes.ruleId}`,
      outcome: 'success',
      details: `Reviewer set ${ruleRes.ruleId} to ${decision}. Note: ${ruleRes.humanReview.note}`,
    });
    writeStore(store);

    res.json({ analysis });
  });

  // Inspector Legal Metrology enforcement action (Show-Cause Notice, Seizure Memo, Compounding Order)
  app.post('/api/analyses/:id/enforcement', (req, res) => {
    const role = resolveRequestRole(req);
    if (!role || !canRolePerform(role, 'adjudicate_review')) {
      denyRoleAction(
        res,
        role,
        'ENFORCEMENT_ACTION_DENIED',
        req.params.id,
        'Only Legal Metrology Inspectors can issue Show-Cause Notices, Seizure Memos, or Compounding Orders.'
      );
      return;
    }

    const {
      actionType,
      retailerName,
      retailerGstin,
      premisesAddress,
      officerId,
      officerName,
      jurisdiction,
      compoundingFeeInr,
      seizedQuantity,
      notes,
    } = req.body as {
      actionType: EnforcementActionType;
      retailerName: string;
      retailerGstin?: string;
      premisesAddress: string;
      officerId: string;
      officerName?: string;
      jurisdiction?: string;
      compoundingFeeInr?: number | null;
      seizedQuantity?: string;
      notes: string;
    };

    const validTypes: EnforcementActionType[] = [
      'show_cause_notice',
      'seizure_memo',
      'compounding_order',
    ];
    if (!validTypes.includes(actionType)) {
      res.status(400).json({ error: 'Invalid Legal Metrology enforcement action type.' });
      return;
    }
    if (!retailerName?.trim() || !premisesAddress?.trim() || !officerId?.trim() || !notes?.trim()) {
      res.status(400).json({
        error: 'Retailer name, premises address, Inspector ID, and statutory remarks are required.',
      });
      return;
    }

    const store = readStore();
    const analysis = store.analyses.find((a) => a.analysisId === req.params.id);
    if (!analysis) {
      res.status(404).json({ error: 'Inspection record not found.' });
      return;
    }

    const statutorySection =
      actionType === 'show_cause_notice'
        ? 'Legal Metrology Act, 2009 · Sec. 18 & Sec. 36 / LMPC Rule 6'
        : actionType === 'seizure_memo'
          ? 'Legal Metrology Act, 2009 · Sec. 15 (Search & Seizure Power)'
          : 'Legal Metrology Act, 2009 · Sec. 48 (Compounding of Offences)';

    const loc = analysis.productContext.location;
    const action: EnforcementActionRecord = {
      actionId: createId('ENF'),
      actionType,
      issuedAt: new Date().toISOString(),
      officerId: officerId.trim(),
      officerName: (officerName || 'Legal Metrology Inspector').trim(),
      jurisdiction: (jurisdiction || loc?.state || 'Legal Metrology State Circle').trim(),
      retailerName: retailerName.trim(),
      retailerGstin: (retailerGstin || 'UNREGISTERED / URP').trim().toUpperCase(),
      premisesAddress: premisesAddress.trim(),
      locationLabel: loc ? `${loc.city}, ${loc.state}` : 'Field Inspection Premises',
      lat: loc?.lat ?? null,
      lng: loc?.lng ?? null,
      statutorySection,
      compoundingFeeInr:
        actionType === 'compounding_order' && Number.isFinite(Number(compoundingFeeInr))
          ? Number(compoundingFeeInr)
          : null,
      seizedQuantity:
        actionType === 'seizure_memo' && seizedQuantity?.trim() ? seizedQuantity.trim() : null,
      notes: notes.trim(),
    };

    analysis.enforcementActions = [action, ...(analysis.enforcementActions ?? [])];
    store.auditEvents.unshift({
      eventId: createId('EVT'),
      timestamp: action.issuedAt,
      actor: `${action.officerName} (${action.officerId})`,
      role: 'inspector',
      action: `ENFORCEMENT_${actionType.toUpperCase()}`,
      target: `${analysis.analysisId}:${action.actionId}`,
      outcome: 'success',
      details: `Issued ${actionType.replace(/_/g, ' ')} against ${action.retailerName} (GSTIN: ${action.retailerGstin}) under ${statutorySection}.`,
    });
    writeStore(store);

    res.status(201).json({ analysis, action });
  });

  // Government Officer Verification Queue & Parichay / .gov.in onboarding
  app.post('/api/auth/gov-verification', (req, res) => {
    const body = req.body as {
      role?: 'inspector' | 'maintainer';
      fullName?: string;
      officialEmail?: string;
      authChannel?: 'gov_email' | 'parichay_sso';
      gazettedOfficerId?: string;
      jurisdictionCircle?: string;
    };

    if (body.role !== 'inspector' && body.role !== 'maintainer') {
      res.status(400).json({ error: 'Government verification applies only to Inspector and Admin portals.' });
      return;
    }

    const validation = validateGovtVerificationInput({
      role: body.role,
      fullName: String(body.fullName || ''),
      officialEmail: String(body.officialEmail || ''),
      authChannel: body.authChannel === 'parichay_sso' ? 'parichay_sso' : 'gov_email',
      gazettedOfficerId: String(body.gazettedOfficerId || ''),
      jurisdictionCircle: String(body.jurisdictionCircle || ''),
    });

    if (!validation.valid || !validation.identity) {
      res.status(400).json({ error: validation.error || 'Invalid government officer credentials.' });
      return;
    }

    const store = readStore();
    const cleanGazetteId = String(body.gazettedOfficerId || '').trim().toUpperCase();
    const existing = store.inspectorVerifications.find(
      (v) => v.gazettedOfficerId.toUpperCase() === cleanGazetteId
    );
    const now = new Date().toISOString();

    let verification: InspectorVerificationRecord;
    if (existing) {
      existing.fullName = validation.identity.fullName;
      existing.officialEmail = validation.identity.email;
      existing.jurisdictionCircle = validation.identity.jurisdictionOrZone;
      existing.authChannel = body.authChannel === 'parichay_sso' ? 'parichay_sso' : 'gov_email';
      if (existing.status === 'revoked') {
        existing.status = 'pending';
        existing.reviewedAt = null;
        existing.reviewedBy = null;
      }
      verification = existing;
    } else {
      verification = {
        verificationId: createId('VER'),
        submittedAt: now,
        reviewedAt: null,
        reviewedBy: null,
        role: body.role,
        fullName: validation.identity.fullName,
        officialEmail: validation.identity.email,
        authChannel: body.authChannel === 'parichay_sso' ? 'parichay_sso' : 'gov_email',
        gazettedOfficerId: cleanGazetteId,
        jurisdictionCircle: validation.identity.jurisdictionOrZone,
        status: 'pending',
        reviewNote: null,
      };
      store.inspectorVerifications.unshift(verification);
    }

    store.auditEvents.unshift({
      eventId: createId('EVT'),
      timestamp: now,
      actor: `${validation.identity.fullName} (${cleanGazetteId})`,
      role: body.role,
      action: 'GOVT_OFFICER_VERIFICATION_SUBMITTED',
      target: verification.verificationId,
      outcome: 'success',
      details: `Authenticated via ${verification.authChannel} for ${verification.jurisdictionCircle} (Status: ${verification.status}).`,
    });
    writeStore(store);

    res.status(201).json({ identity: validation.identity, verification });
  });

  app.get('/api/admin/verifications', (req, res) => {
    const role = resolveRequestRole(req);
    if (!role || !canRolePerform(role, 'manage_rules')) {
      denyRoleAction(
        res,
        role,
        'ADMIN_VERIFICATIONS_DENIED',
        'inspector-verifications',
        'Only Central Standards Administrators can view the Inspector Gazette verification queue.'
      );
      return;
    }
    const store = readStore();
    res.json({ verifications: store.inspectorVerifications });
  });

  app.post('/api/admin/verifications/:id/status', (req, res) => {
    const role = resolveRequestRole(req);
    if (!role || !canRolePerform(role, 'manage_rules')) {
      denyRoleAction(
        res,
        role,
        'ADMIN_VERIFICATION_UPDATE_DENIED',
        req.params.id,
        'Only Central Standards Administrators can approve or revoke Gazette Officer IDs.'
      );
      return;
    }

    const { status, reviewNote } = req.body as {
      status: 'approved' | 'revoked';
      reviewNote?: string;
    };
    if (status !== 'approved' && status !== 'revoked') {
      res.status(400).json({ error: 'Verification status must be "approved" or "revoked".' });
      return;
    }

    const store = readStore();
    const record = store.inspectorVerifications.find((v) => v.verificationId === req.params.id);
    if (!record) {
      res.status(404).json({ error: 'Officer verification record not found.' });
      return;
    }

    record.status = status;
    record.reviewedAt = new Date().toISOString();
    record.reviewedBy = 'Dr. Ananya Verma (Central Standards Admin)';
    record.reviewNote =
      reviewNote?.trim() ||
      (status === 'approved'
        ? 'Approved after Gazette Officer ID cross-check.'
        : 'Revoked pending jurisdiction re-validation.');

    store.auditEvents.unshift({
      eventId: createId('EVT'),
      timestamp: record.reviewedAt,
      actor: record.reviewedBy,
      role: 'maintainer',
      action: status === 'approved' ? 'OFFICER_GAZETTE_APPROVED' : 'OFFICER_GAZETTE_REVOKED',
      target: `${record.verificationId}:${record.gazettedOfficerId}`,
      outcome: 'success',
      details: `${status.toUpperCase()} officer ${record.fullName} (${record.gazettedOfficerId}) · ${record.reviewNote}`,
    });
    writeStore(store);

    res.json({ verification: record, verifications: store.inspectorVerifications });
  });

  // Public Consumer Quick Label Scan (lightweight non-persisted check)
  app.post('/api/public/quick-scan', (req, res) => {
    upload.array('images', 2)(req, res, async (uploadErr) => {
      try {
        if (uploadErr) {
          res.status(400).json({ error: uploadErr.message || 'Image upload failed.' });
          return;
        }
        const files = (req.files as Express.Multer.File[]) || [];
        if (files.length === 0) {
          res.status(400).json({ error: 'Please upload at least one package photo to scan.' });
          return;
        }

        const validatedAssets: Array<{
          imageId: string;
          side: PackageSideLabel;
          mimeType: string;
          base64Data: string;
        }> = [];
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          const val = validateImageBuffer(f.buffer, f.mimetype, f.size);
          if (!val.valid || !val.detectedMime) {
            res.status(400).json({ error: val.error || 'Unsupported image file.' });
            return;
          }
          validatedAssets.push({
            imageId: `QSCAN-${i + 1}`,
            side: i === 0 ? 'front' : 'back',
            mimeType: val.detectedMime,
            base64Data: f.buffer.toString('base64'),
          });
        }

        const productContext: ProductContext = {
          productNameHint: String(req.body.productNameHint || '').trim(),
          category: (req.body.category as ProductCategory) || 'packaged_food',
          origin: (req.body.origin as PackageOrigin) === 'imported' ? 'imported' : 'domestic',
          isWholesale: false,
        };

        const store = readStore();
        const activeRuleSet = getActiveRuleSet(store);
        if (!activeRuleSet) {
          res.status(409).json({ error: 'No active rule set available.' });
          return;
        }

        const extraction = await extractPackageImagesWithGemini(validatedAssets, productContext);
        const ruleResults = evaluateCompliance(
          activeRuleSet.rules,
          extraction.mergedFields,
          productContext,
          validatedAssets.length
        );
        const { overallStatus, summaryCounts } = aggregateOverallStatus(ruleResults);
        const ocrQr = extraction.perImageOcr.find((o) => o.ocrDetectedQrText)?.ocrDetectedQrText ?? null;
        const qrVerification = crossVerifyQrData(
          extraction.mergedFields,
          ocrQr,
          ocrQr ? 'ocr_detected' : 'none'
        );
        const catalog = loadDatasetCatalog();
        const previewRecord: AnalysisRecord = {
          analysisId: createId('QSCAN'),
          createdAt: new Date().toISOString(),
          createdBy: 'Public Consumer Quick Scan',
          role: 'public',
          processingStatus: 'completed',
          errorMessage: null,
          productContext,
          ruleSetVersionId: activeRuleSet.versionId,
          images: [],
          extractedFields: extraction.mergedFields,
          ruleResults,
          qrVerification,
          overallStatus,
          summaryCounts,
        };
        const insights = getEnrichedAnalysisInsights(previewRecord, catalog);
        res.json({ scan: { ...previewRecord, ...insights } });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Quick label scan failed.';
        res.status(500).json({ error: message });
      }
    });
  });

  // Get rule-set versions & audit events
  app.get('/api/rules', (_req, res) => {
    const store = readStore();
    res.json({
      ruleSetVersions: store.ruleSetVersions,
      activeVersion: getActiveRuleSet(store) ?? null,
      auditEvents: store.auditEvents.slice(0, 100),
    });
  });

  // Save/update draft rule set (Maintainer only — FR-020, AUTH-06)
  app.post('/api/rules/draft', (req, res) => {
    const resolvedRole = resolveRequestRole(req);
    const { versionId, name, sourceCitation, rules } = req.body as {
      role?: UserRole;
      versionId: string;
      name: string;
      sourceCitation: string;
      rules: RuleDefinition[];
    };

    if (!resolvedRole || !canRolePerform(resolvedRole, 'manage_rules')) {
      const store = readStore();
      store.auditEvents.unshift({
        eventId: createId('EVT'),
        timestamp: new Date().toISOString(),
        actor: 'Unauthorized Role Attempt',
        role: resolvedRole || 'inspector',
        action: 'RULE_DRAFT_UPDATE',
        target: versionId || 'draft',
        outcome: 'denied',
        details: 'Role lacked Rule Maintainer permissions.',
      });
      writeStore(store);
      res.status(403).json({ error: 'Only Rule Maintainers can edit or create draft rule sets.' });
      return;
    }

    if (!versionId || !Array.isArray(rules) || rules.length === 0) {
      res.status(400).json({ error: 'Draft versionId and at least one rule are required.' });
      return;
    }

    for (const r of rules) {
      const errs = validateRuleConfiguration({ ...r, versionId });
      if (errs.length > 0) {
        res.status(400).json({ error: `Invalid rule ${r.ruleId || ''}: ${errs.join(' ')}` });
        return;
      }
    }

    const store = readStore();
    const existingIdx = store.ruleSetVersions.findIndex(
      (v) => v.versionId === versionId && v.status === 'draft'
    );

    const draftVersion: RuleSetVersion = {
      versionId,
      name: name || `Draft ${versionId}`,
      status: 'draft',
      publishedAt: null,
      publishedBy: null,
      sourceCitation: sourceCitation || 'LMPC Rules, 2011',
      rules: rules.map((r) => ({ ...r, versionId, status: 'active' })),
    };

    if (existingIdx >= 0) {
      store.ruleSetVersions[existingIdx] = draftVersion;
    } else {
      store.ruleSetVersions.unshift(draftVersion);
    }

    store.auditEvents.unshift({
      eventId: createId('EVT'),
      timestamp: new Date().toISOString(),
      actor: 'Rule Maintainer',
      role: 'maintainer',
      action: 'RULE_DRAFT_SAVED',
      target: versionId,
      outcome: 'success',
      details: `Saved draft rule set ${versionId} (${rules.length} rules). Historical reports remain unchanged.`,
    });
    writeStore(store);

    res.json({ draft: draftVersion, ruleSetVersions: store.ruleSetVersions });
  });

  // Publish a draft rule set as the new active version (FR-021, BR-02, BR-08, AT-10)
  app.post('/api/rules/publish', (req, res) => {
    const resolvedRole = resolveRequestRole(req);
    const { versionId } = req.body as { role?: UserRole; versionId: string };

    if (!resolvedRole || !canRolePerform(resolvedRole, 'manage_rules')) {
      denyRoleAction(
        res,
        resolvedRole,
        'RULE_PUBLISH_DENIED',
        versionId || 'publish',
        'Only Rule Maintainers can publish rule-set versions.'
      );
      return;
    }

    const store = readStore();
    const draft = store.ruleSetVersions.find(
      (v) => v.versionId === versionId && v.status === 'draft'
    );
    if (!draft) {
      res.status(404).json({ error: `Draft rule-set version "${versionId}" not found.` });
      return;
    }

    // Archive current active version without mutating any historical analysis records (BR-08)
    for (const v of store.ruleSetVersions) {
      if (v.status === 'active') {
        v.status = 'archived';
      }
    }

    draft.status = 'active';
    draft.publishedAt = new Date().toISOString();
    draft.publishedBy = 'Rule Maintainer';

    store.auditEvents.unshift({
      eventId: createId('EVT'),
      timestamp: draft.publishedAt,
      actor: 'Rule Maintainer',
      role: 'maintainer',
      action: 'RULE_VERSION_PUBLISHED',
      target: versionId,
      outcome: 'success',
      details: `Published ${versionId} as active rule set. Prior inspections preserve their original version IDs.`,
    });
    store.notifications.unshift({
      notificationId: createId('NTF'),
      createdAt: draft.publishedAt,
      type: 'rule_update',
      severity: 'info',
      title: `New Rule Set Published: ${versionId}`,
      message: `${draft.name} (${draft.rules.length} active checks) is now live for all upcoming compliance screenings.`,
      regionLabel: 'All India',
      city: 'Central Desk',
      state: 'National',
      targetTab: 'rules',
      read: false,
      actionLabel: 'Inspect Rules',
    });
    writeStore(store);

    res.json({
      activeVersion: draft,
      ruleSetVersions: store.ruleSetVersions,
      auditEvents: store.auditEvents.slice(0, 100),
    });
  });

  // List consumer complaints (scoped to submitter token for public consumers to prevent third-party PII leaks)
  app.get('/api/complaints', (req, res) => {
    const role = resolveRequestRole(req) ?? 'public';
    const rawTracker = req.headers['x-client-tracker-id'];
    const clientTrackerId = (Array.isArray(rawTracker) ? rawTracker[0] : rawTracker || '').trim();

    const store = readStore();
    const sorted = [...store.complaints].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const visible =
      role === 'public'
        ? sorted.filter((c) => Boolean(clientTrackerId && c.submitterToken === clientTrackerId))
        : sorted;

    const sanitized = visible.map(({ submitterToken: _hidden, ...rest }) => rest);
    res.json({ complaints: sanitized });
  });

  // File a new geo-tagged consumer complaint (supports multipart form with optional evidence image OR JSON)
  app.post('/api/complaints', (req, res) => {
    const contentType = req.headers['content-type'] || '';
    const processSubmission = (file?: Express.Multer.File) => {
      const submitterRole = resolveRequestRole(req) ?? 'public';
      if (!canRolePerform(submitterRole, 'file_complaint')) {
        denyRoleAction(
          res,
          submitterRole,
          'COMPLAINT_SUBMIT_DENIED',
          'complaint',
          'MSME manufacturer accounts cannot submit consumer enforcement complaints.'
        );
        return;
      }

      let evidenceDataUrl: string | null = null;
      if (file) {
        const validation = validateImageBuffer(file.buffer, file.mimetype, file.size);
        if (!validation.valid || !validation.detectedMime) {
          res.status(400).json({ error: validation.error || 'Unsupported evidence image.' });
          return;
        }
        evidenceDataUrl = `data:${validation.detectedMime};base64,${file.buffer.toString('base64')}`;
      }

      const productName = String(req.body.productName || '').trim();
      const brandOrSeller = String(req.body.brandOrSeller || '').trim();
      const description = String(req.body.description || '').trim();
      const issueType = String(req.body.issueType || 'overcharging_mrp') as ComplaintIssueType;
      const category = (req.body.category as ProductCategory) || 'packaged_food';
      const reporterName =
        String(req.body.reporterName || '').trim() ||
        (submitterRole === 'public' ? 'General Public Consumer' : 'Concerned Consumer');
      const reporterContact = String(req.body.reporterContact || '').trim() || 'Not provided';
      const linkedAnalysisId = req.body.linkedAnalysisId
        ? String(req.body.linkedAnalysisId).trim()
        : null;

      if (!productName || !brandOrSeller || !description) {
        res.status(400).json({
          error: 'Product name, seller/brand, and issue description are required to file a complaint.',
        });
        return;
      }

      const validIssueTypes: ComplaintIssueType[] = [
        'overcharging_mrp',
        'missing_declarations',
        'expired_or_tampered_date',
        'misplaced_fssai',
        'qr_mismatch',
        'suspected_counterfeit',
      ];
      if (!validIssueTypes.includes(issueType)) {
        res.status(400).json({ error: 'Invalid complaint issue category.' });
        return;
      }

      const printedMrpRaw = req.body.printedMrp;
      const chargedPriceRaw = req.body.chargedPrice;
      const printedMrp =
        printedMrpRaw !== undefined && printedMrpRaw !== null && String(printedMrpRaw).trim() !== ''
          ? Number(printedMrpRaw)
          : null;
      const chargedPrice =
        chargedPriceRaw !== undefined && chargedPriceRaw !== null && String(chargedPriceRaw).trim() !== ''
          ? Number(chargedPriceRaw)
          : null;

      let location: GeoLocation = presetToGeoLocation(INDIAN_CITY_PRESETS[0]);
      if (req.body.location) {
        try {
          const rawLoc =
            typeof req.body.location === 'string'
              ? JSON.parse(req.body.location)
              : req.body.location;
          if (
            rawLoc &&
            typeof rawLoc.city === 'string' &&
            typeof rawLoc.state === 'string' &&
            Number.isFinite(Number(rawLoc.lat)) &&
            Number.isFinite(Number(rawLoc.lng))
          ) {
            location = {
              city: rawLoc.city.trim(),
              state: rawLoc.state.trim(),
              district: typeof rawLoc.district === 'string' ? rawLoc.district.trim() : undefined,
              lat: Number(rawLoc.lat),
              lng: Number(rawLoc.lng),
              source: rawLoc.source === 'gps' ? 'gps' : 'city_preset',
            };
          }
        } catch {
          // keep default
        }
      }

      const { severity, overchargeAmount } = computeComplaintSeverity(
        issueType,
        printedMrp !== null && Number.isFinite(printedMrp) ? printedMrp : null,
        chargedPrice !== null && Number.isFinite(chargedPrice) ? chargedPrice : null
      );

      const store = readStore();
      const now = new Date().toISOString();
      const complaintId = createId('CMP');

      const rawTracker = req.headers['x-client-tracker-id'];
      const submitterToken = (Array.isArray(rawTracker) ? rawTracker[0] : rawTracker || '').trim() || undefined;

      const complaint: ConsumerComplaint = {
        complaintId,
        createdAt: now,
        updatedAt: now,
        productName,
        brandOrSeller,
        category,
        issueType,
        description,
        printedMrp: printedMrp !== null && Number.isFinite(printedMrp) ? printedMrp : null,
        chargedPrice: chargedPrice !== null && Number.isFinite(chargedPrice) ? chargedPrice : null,
        overchargeAmount,
        location,
        evidenceDataUrl,
        linkedAnalysisId,
        status: 'submitted',
        severity,
        reporterName,
        reporterContact,
        assignedOfficer: `${location.city} Legal Metrology Desk`,
        resolutionNote: null,
        submitterToken,
      };

      const newAlerts = generateNotificationsForComplaint(
        complaint,
        store.complaints,
        createId
      );

      store.complaints.unshift(complaint);
      if (newAlerts.length > 0) {
        store.notifications.unshift(...newAlerts);
      }
      store.auditEvents.unshift({
        eventId: createId('EVT'),
        timestamp: now,
        actor: reporterName,
        role: submitterRole,
        action: 'COMPLAINT_SUBMITTED',
        target: complaintId,
        outcome: 'success',
        details: `Consumer complaint filed (${submitterRole}) for "${productName}" in ${location.city}, ${location.state}.`,
      });
      writeStore(store);

      const { submitterToken: _hidden, ...publicComplaint } = complaint;
      res.status(201).json({ complaint: publicComplaint, newNotifications: newAlerts });
    };

    if (contentType.includes('multipart/form-data')) {
      upload.single('evidence')(req, res, (uploadErr) => {
        if (uploadErr) {
          res.status(400).json({ error: uploadErr.message || 'Invalid complaint evidence upload.' });
          return;
        }
        processSubmission(req.file);
      });
      return;
    }

    processSubmission(undefined);
  });

  // Update consumer complaint status & officer note (Inspector or Maintainer)
  app.post('/api/complaints/:id/status', (req, res) => {
    const resolvedRole = resolveRequestRole(req);
    const { status, resolutionNote, assignedOfficer } = req.body as {
      role?: UserRole;
      status: ComplaintStatus;
      resolutionNote?: string;
      assignedOfficer?: string;
    };

    if (!resolvedRole || !canRolePerform(resolvedRole, 'triage_complaint')) {
      res.status(403).json({
        error: 'Only Legal Metrology Inspectors or Rule Maintainers can triage consumer complaints.',
      });
      return;
    }
    const role = resolvedRole;

    const validStatuses: ComplaintStatus[] = [
      'submitted',
      'under_review',
      'escalated',
      'resolved',
      'dismissed',
    ];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ error: 'Invalid complaint status value.' });
      return;
    }

    const store = readStore();
    const complaint = store.complaints.find((c) => c.complaintId === req.params.id);
    if (!complaint) {
      res.status(404).json({ error: 'Consumer complaint ticket not found.' });
      return;
    }

    complaint.status = status;
    complaint.updatedAt = new Date().toISOString();
    if (typeof resolutionNote === 'string' && resolutionNote.trim()) {
      complaint.resolutionNote = resolutionNote.trim();
    }
    if (typeof assignedOfficer === 'string' && assignedOfficer.trim()) {
      complaint.assignedOfficer = assignedOfficer.trim();
    }

    store.auditEvents.unshift({
      eventId: createId('EVT'),
      timestamp: complaint.updatedAt,
      actor: role === 'maintainer' ? 'Rule Maintainer' : 'Legal Metrology Inspector',
      role,
      action: 'COMPLAINT_STATUS_UPDATED',
      target: complaint.complaintId,
      outcome: 'success',
      details: `Updated ${complaint.complaintId} status to ${status}.`,
    });
    writeStore(store);

    res.json({ complaint });
  });

  // Log outbound 1-click Government Portal grievance redirect (NCH / INGRAM or FSSAI Connect)
  app.post('/api/complaints/govt-handoff', (req, res) => {
    const submitterRole = resolveRequestRole(req) ?? 'public';
    const {
      productName,
      brandOrSeller,
      govtPortalName,
      govtPortalRef,
      linkedAnalysisId,
      city,
      state,
    } = req.body as {
      productName?: string;
      brandOrSeller?: string;
      govtPortalName?: string;
      govtPortalRef?: string;
      linkedAnalysisId?: string | null;
      city?: string;
      state?: string;
    };

    const store = readStore();
    const now = new Date().toISOString();
    store.auditEvents.unshift({
      eventId: createId('EVT'),
      timestamp: now,
      actor: submitterRole === 'inspector' ? 'Legal Metrology Inspector' : 'Public Consumer',
      role: submitterRole,
      action: 'GOVT_PORTAL_REDIRECT_INITIATED',
      target: govtPortalRef || linkedAnalysisId || 'NCH-INGRAM',
      outcome: 'success',
      details: `Pre-filled grievance dossier prepared & redirected to ${govtPortalName || 'National Consumer Helpline (INGRAM)'} for "${productName || 'Packaged Commodity'}" (${brandOrSeller || 'Seller'}) in ${city || 'India'}, ${state || ''}.`,
    });
    writeStore(store);

    res.status(201).json({
      logged: true,
      govtPortalRef: govtPortalRef || createId('NCH'),
      forwardedToGovtAt: now,
    });
  });

  // Smart notifications endpoints (Inspector & Maintainer surveillance only)
  app.get('/api/notifications', (req, res) => {
    const role = resolveRequestRole(req);
    if (role && !canRolePerform(role, 'view_monitoring')) {
      res.status(403).json({
        error: 'Regional surveillance alerts are restricted to Inspectors and Administrators.',
      });
      return;
    }
    const store = readStore();
    const sorted = [...store.notifications].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    res.json({ notifications: sorted });
  });

  app.post('/api/notifications/:id/read', (req, res) => {
    const role = resolveRequestRole(req);
    if (role && !canRolePerform(role, 'view_monitoring')) {
      res.status(403).json({
        error: 'Regional surveillance alerts are restricted to Inspectors and Administrators.',
      });
      return;
    }
    const store = readStore();
    const ntf = store.notifications.find((n) => n.notificationId === req.params.id);
    if (!ntf) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    ntf.read = true;
    writeStore(store);
    res.json({ notification: ntf });
  });

  app.post('/api/notifications/read-all', (req, res) => {
    const role = resolveRequestRole(req);
    if (role && !canRolePerform(role, 'view_monitoring')) {
      res.status(403).json({
        error: 'Regional surveillance alerts are restricted to Inspectors and Administrators.',
      });
      return;
    }
    const store = readStore();
    for (const ntf of store.notifications) {
      ntf.read = true;
    }
    writeStore(store);
    res.json({ notifications: store.notifications });
  });

  // Real Open Food Facts Indian Packaged Products Dataset routes
  app.get('/api/dataset/summary', (_req, res) => {
    const catalog = loadDatasetCatalog();
    res.json(getDatasetSummary(catalog));
  });

  app.get('/api/dataset/products', (req, res) => {
    const catalog = loadDatasetCatalog();
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const rawCat = typeof req.query.category === 'string' ? req.query.category : 'all';
    const rawOrigin = typeof req.query.origin === 'string' ? req.query.origin : 'all';
    const limit = Number.isFinite(Number(req.query.limit)) ? Number(req.query.limit) : 12;
    const offset = Number.isFinite(Number(req.query.offset)) ? Number(req.query.offset) : 0;

    const allowedCategories = new Set([
      'all',
      'packaged_food',
      'beverages',
      'cosmetics',
      'household_goods',
      'pharma_otc',
      'imported_goods',
    ]);
    const category = allowedCategories.has(rawCat)
      ? (rawCat as ProductCategory | 'all')
      : 'all';
    const origin =
      rawOrigin === 'domestic' || rawOrigin === 'imported' ? rawOrigin : 'all';

    const result = searchDatasetProducts(catalog, {
      q,
      category,
      origin,
      limit,
      offset,
    });

    res.json({
      products: result.products,
      total: result.total,
      summary: getDatasetSummary(catalog),
    });
  });

  app.get('/api/dataset/products/:code', (req, res) => {
    const catalog = loadDatasetCatalog();
    const found = findDatasetProductByCode(catalog, req.params.code);
    if (!found) {
      res.status(404).json({ error: 'Product barcode not found in dataset.' });
      return;
    }
    res.json({ product: found });
  });

  app.get('/api/dataset/image-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    const check = validateOffImageProxyUrl(rawUrl);
    if (!check.valid || !check.url) {
      res.status(400).json({ error: check.error || 'Invalid image URL.' });
      return;
    }

    try {
      const upstream = await fetch(check.url.toString(), {
        redirect: 'error',
        signal: AbortSignal.timeout(4000),
        headers: {
          'User-Agent': 'LabelSure/1.0 (compliance-inspection)',
        },
      });
      if (!upstream.ok) {
        res.status(502).json({ error: `Upstream image host returned HTTP ${upstream.status}.` });
        return;
      }

      const arrayBuf = await upstream.arrayBuffer();
      const buf = Buffer.from(arrayBuf);
      const declaredMime = upstream.headers.get('content-type') || 'image/jpeg';
      const validation = validateImageBuffer(buf, declaredMime, buf.byteLength);
      if (!validation.valid || !validation.detectedMime) {
        res.status(502).json({ error: validation.error || 'Upstream response was not a valid image.' });
        return;
      }

      res.setHeader('Content-Type', validation.detectedMime);
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(buf);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to fetch dataset image.';
      res.status(502).json({ error: message });
    }
  });

  // Ensure unknown /api/* routes and Express errors always return JSON instead of HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        const message = err instanceof Error ? err.message : 'Unexpected server error.';
        res.status(500).json({ error: message });
        return;
      }
      next(err);
    }
  );

  const resolveArg = (flag: string): string | undefined => {
    const eqPrefix = `${flag}=`;
    for (let i = 0; i < process.argv.length; i += 1) {
      const arg = process.argv[i];
      if (arg.startsWith(eqPrefix)) {
        return arg.slice(eqPrefix.length);
      }
      if (arg === flag && i + 1 < process.argv.length) {
        return process.argv[i + 1];
      }
    }
    return undefined;
  };

  const isProd = process.env.NODE_ENV === 'production';
  const argPort = resolveArg('--port');
  const nginxPort = process.env.NGINX_PORT;
  const rawEnvPort = process.env.PORT;
  const fallbackDevPort = process.env.DEFAULT_APP_PORT || '3000';
  const resolvedPort = Number(
    argPort ||
      (!isProd && rawEnvPort && nginxPort && rawEnvPort === nginxPort
        ? fallbackDevPort
        : rawEnvPort || fallbackDevPort)
  );
  const PORT = Number.isFinite(resolvedPort) && resolvedPort > 0 ? resolvedPort : 3000;
  const HOST = resolveArg('--host') || process.env.HOST || '0.0.0.0';

  // Vite dev middleware or static production build
  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: !disableHmr,
        ws: disableHmr ? false : undefined,
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    vitePromise.catch((err) => {
      console.error('Failed to initialize Vite dev middleware:', err);
    });
    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const tryListen = (port: number) => {
    const httpServer = app.listen(port, HOST, () => {
      console.log(`\n======================================================`);
      console.log(`🚀 LabelSure server listening on http://localhost:${port}`);
      console.log(`   Network address: http://${HOST}:${port}`);
      console.log(`======================================================\n`);
    });
    // Keep sockets open longer than Nginx default keepalive & allow multi-side OCR requests cleanly
    httpServer.keepAliveTimeout = 65_000;
    httpServer.headersTimeout = 66_000;
    httpServer.requestTimeout = 180_000;
    httpServer.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE' && !isProd && port < PORT + 10) {
        console.warn(`⚠️ Port ${port} is already in use. Automatically trying port ${port + 1}...`);
        tryListen(port + 1);
      } else {
        console.error(`HTTP server listen error on ${HOST}:${port}:`, err);
        process.exit(1);
      }
    });
  };

  tryListen(PORT);
}

startServer().catch((err) => {
  console.error('Failed to start LabelSure server:', err);
  process.exit(1);
});
