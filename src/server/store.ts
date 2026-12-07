import fs from 'node:fs';
import path from 'node:path';
import { sanitizeDetectedEvidence } from '../shared/complianceEngine';
import { INITIAL_RULE_SET_VERSIONS, INITIAL_VERSION_ID } from '../shared/rules';
import type {
  AnalysisRecord,
  AuditEvent,
  ConsumerComplaint,
  InspectorVerificationRecord,
  RuleSetVersion,
  SmartNotification,
} from '../shared/types';
import {
  SEED_COMPLAINTS,
  SEED_GEO_ANALYSES,
  SEED_INSPECTOR_VERIFICATIONS,
  SEED_NOTIFICATIONS,
} from './seedMonitoring';

export interface StoreData {
  analyses: AnalysisRecord[];
  ruleSetVersions: RuleSetVersion[];
  auditEvents: AuditEvent[];
  complaints: ConsumerComplaint[];
  notifications: SmartNotification[];
  inspectorVerifications: InspectorVerificationRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'labelsure.json');

function createInitialStore(): StoreData {
  return {
    analyses: structuredClone(SEED_GEO_ANALYSES),
    ruleSetVersions: structuredClone(INITIAL_RULE_SET_VERSIONS),
    auditEvents: [
      {
        eventId: 'EVT-INIT-001',
        timestamp: '2026-10-15T09:30:00.000Z',
        actor: 'Central Legal Metrology Rule Maintainer',
        role: 'maintainer',
        action: 'RULE_SET_PUBLISHED',
        target: INITIAL_VERSION_ID,
        outcome: 'success',
        details: 'Published baseline LMPC 2011 + FSSAI Display active rule set (11 verified rules).',
      },
    ],
    complaints: structuredClone(SEED_COMPLAINTS),
    notifications: structuredClone(SEED_NOTIFICATIONS),
    inspectorVerifications: structuredClone(SEED_INSPECTOR_VERIFICATIONS),
  };
}

export function readStore(): StoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DATA_FILE)) {
      const initial = createInitialStore();
      fs.writeFileSync(DATA_FILE, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    let migrated = false;

    if (!parsed.ruleSetVersions || parsed.ruleSetVersions.length === 0) {
      parsed.ruleSetVersions = structuredClone(INITIAL_RULE_SET_VERSIONS);
      migrated = true;
    }
    if (!parsed.analyses) {
      parsed.analyses = structuredClone(SEED_GEO_ANALYSES);
      migrated = true;
    } else if (!parsed.analyses.some((a) => Boolean(a.productContext?.location))) {
      parsed.analyses = [...parsed.analyses, ...structuredClone(SEED_GEO_ANALYSES)];
      migrated = true;
    } else {
      const seedById = new Map(SEED_GEO_ANALYSES.map((s) => [s.analysisId, s]));
      parsed.analyses = parsed.analyses.map((existing) => {
        const freshSeed = seedById.get(existing.analysisId);
        if (
          freshSeed &&
          (existing.ruleResults.length !== existing.summaryCounts?.total ||
            existing.extractedFields.length === 0)
        ) {
          migrated = true;
          return {
            ...structuredClone(freshSeed),
            enforcementActions: existing.enforcementActions,
          };
        }
        let ruleUpdated = false;
        const cleanedRules = (existing.ruleResults || []).map((rule) => {
          const cleanedDetected = sanitizeDetectedEvidence(rule.detected);
          if (cleanedDetected !== rule.detected) {
            ruleUpdated = true;
            return { ...rule, detected: cleanedDetected };
          }
          return rule;
        });
        if (ruleUpdated) {
          migrated = true;
          return { ...existing, ruleResults: cleanedRules };
        }
        return existing;
      });
    }
    if (!parsed.auditEvents) {
      parsed.auditEvents = [];
      migrated = true;
    }
    if (!parsed.complaints) {
      parsed.complaints = structuredClone(SEED_COMPLAINTS);
      migrated = true;
    }
    if (!parsed.notifications) {
      parsed.notifications = structuredClone(SEED_NOTIFICATIONS);
      migrated = true;
    }
    if (!parsed.inspectorVerifications) {
      parsed.inspectorVerifications = structuredClone(SEED_INSPECTOR_VERIFICATIONS);
      migrated = true;
    }

    const store = parsed as StoreData;
    if (migrated) {
      writeStore(store);
    }
    return store;
  } catch {
    return createInitialStore();
  }
}

export function writeStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data), 'utf-8');
  fs.renameSync(tmpFile, DATA_FILE);
}

export function mutateStore<T>(mutator: (store: StoreData) => T): T {
  const store = readStore();
  const result = mutator(store);
  writeStore(store);
  return result;
}

export function getActiveRuleSet(store: StoreData): RuleSetVersion | undefined {
  return store.ruleSetVersions.find((v) => v.status === 'active');
}

