import type { AnalysisRecord, UserRole } from './types';

export type WorkspaceTab = 'inspect' | 'history' | 'monitoring' | 'complaints' | 'rules';

export type RoleAction =
  | 'run_inspection'
  | 'view_reports'
  | 'adjudicate_review'
  | 'delete_analysis'
  | 'view_monitoring'
  | 'file_complaint'
  | 'triage_complaint'
  | 'manage_rules';

export type RoleFeatureId =
  | 'upload_ocr'
  | 'live_webcam'
  | 'reports_history'
  | 'monitoring_heatmap'
  | 'consumer_complaints'
  | 'rule_repository';

export interface RoleFeatureCardCopy {
  id: RoleFeatureId;
  title: string;
  description: string;
  actionLabel: string;
}

export interface RolePermissionSpec {
  role: UserRole;
  shortLabel: string;
  roleHeading: string;
  accessSummary: string;
  allowedTabs: WorkspaceTab[];
  defaultTab: WorkspaceTab;
  navLabels: Partial<Record<WorkspaceTab, string>>;
  headerCta: { label: string; tab: WorkspaceTab };
  actions: Record<RoleAction, boolean>;
  scopeAnalysesToOwnRole: boolean;
  inspectPageCopy: {
    title: string;
    subtitle: string;
    submitLabel: string;
    capabilitiesHeading: string;
  };
  historyPageCopy: {
    title: string;
    subtitle: string;
    newButtonLabel: string;
  };
  monitoringPageCopy: {
    title: string;
    subtitle: string;
  };
  complaintsPageCopy: {
    title: string;
    subtitle: string;
  };
  featureCards: RoleFeatureCardCopy[];
  gatewayFeatureBullets: string[];
}

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissionSpec> = {
  inspector: {
    role: 'inspector',
    shortLabel: 'Inspector',
    roleHeading: 'Legal Metrology Enforcement Officer',
    accessSummary:
      'Field label screening, officer adjudication, regional violation surveillance, and complaint triage.',
    allowedTabs: ['inspect', 'history', 'monitoring', 'complaints'],
    defaultTab: 'inspect',
    navLabels: {
      inspect: 'New Inspection',
      history: 'Reports',
      monitoring: 'Monitoring',
      complaints: 'Complaints',
    },
    headerCta: { label: 'Start Inspection', tab: 'inspect' },
    actions: {
      run_inspection: true,
      view_reports: true,
      adjudicate_review: true,
      delete_analysis: false,
      view_monitoring: true,
      file_complaint: true,
      triage_complaint: true,
      manage_rules: false,
    },
    scopeAnalysesToOwnRole: false,
    inspectPageCopy: {
      title: 'Field Package Compliance Screening',
      subtitle:
        'Screen retail and warehouse packages against LMPC 2011 rules across front, back, and pricing panels',
      submitLabel: 'Run Compliance Check',
      capabilitiesHeading: 'Inspector Enforcement Capabilities',
    },
    historyPageCopy: {
      title: 'Inspection Reports & Evidence',
      subtitle:
        'Review compliance findings, adjudicate flagged declarations, and export court-ready PDF notices',
      newButtonLabel: 'New Inspection',
    },
    monitoringPageCopy: {
      title: 'Regional Violation Surveillance',
      subtitle:
        'Track city violation clusters, live enforcement alerts, and state compliance trends',
    },
    complaintsPageCopy: {
      title: 'Consumer Complaints & Triage',
      subtitle:
        'Investigate citizen-filed MRP overcharging or label violations and update enforcement status',
    },
    featureCards: [
      {
        id: 'upload_ocr',
        title: 'Multi-Side Field Package OCR',
        description:
          'Scan up to 6 package panels during market inspections to detect MRP, net quantity, FSSAI, and dates.',
        actionLabel: 'Upload Labels',
      },
      {
        id: 'live_webcam',
        title: 'Live Camera & QR Audit',
        description:
          'Capture suspect retail packs live and cross-check printed declarations against digital QR payloads.',
        actionLabel: 'Open Camera',
      },
      {
        id: 'reports_history',
        title: 'Officer Review & Notice PDF',
        description:
          'Adjudicate low-confidence findings with human sign-off and export formal enforcement PDF reports.',
        actionLabel: 'Review Reports',
      },
      {
        id: 'monitoring_heatmap',
        title: 'Geo Violation Heatmap',
        description:
          'Inspect district violation hotspots, repeat-offender alerts, and regional compliance rates.',
        actionLabel: 'Open Heatmap',
      },
      {
        id: 'consumer_complaints',
        title: 'Complaint Investigation & Triage',
        description:
          'Review citizen-submitted photo evidence and escalate or resolve overcharging tickets.',
        actionLabel: 'Triage Complaints',
      },
    ],
    gatewayFeatureBullets: [
      'Field Package OCR & Live QR Screening',
      'Officer Adjudication & Statutory PDF Reports',
      'Geo Violation Heatmap & Complaint Triage',
    ],
  },

  manufacturer: {
    role: 'manufacturer',
    shortLabel: 'MSME',
    roleHeading: 'MSME Packaging QA Lead',
    accessSummary:
      'Pre-market label proof screening, QR payload sync checks, and vendor compliance certificates.',
    allowedTabs: ['inspect', 'history'],
    defaultTab: 'inspect',
    navLabels: {
      inspect: 'Pre-Market Check',
      history: 'My Audit Reports',
    },
    headerCta: { label: 'Run Self-Audit', tab: 'inspect' },
    actions: {
      run_inspection: true,
      view_reports: true,
      adjudicate_review: false,
      delete_analysis: false,
      view_monitoring: false,
      file_complaint: false,
      triage_complaint: false,
      manage_rules: false,
    },
    scopeAnalysesToOwnRole: true,
    inspectPageCopy: {
      title: 'Pre-Market Packaging Self-Audit',
      subtitle:
        'Pre-flight cylinder artwork and label proofs against LMPC 2011 rules before commercial print runs',
      submitLabel: 'Run Self-Audit Check',
      capabilitiesHeading: 'MSME Self-Certification Tools',
    },
    historyPageCopy: {
      title: 'MSME Pre-Market Audit Reports',
      subtitle:
        'Inspect your packaging proof results and export verified vendor compliance certificates',
      newButtonLabel: 'New Self-Audit',
    },
    monitoringPageCopy: {
      title: 'Monitoring Restricted',
      subtitle: 'Regional enforcement surveillance is restricted to officers and administrators.',
    },
    complaintsPageCopy: {
      title: 'Complaints Restricted',
      subtitle: 'Consumer complaint triage is restricted to officers, administrators, and public viewers.',
    },
    featureCards: [
      {
        id: 'upload_ocr',
        title: 'Pre-Print Artwork & Label OCR',
        description:
          'Verify SI net quantity, inclusive-of-taxes MRP wording, FSSAI placement, and date formats before printing.',
        actionLabel: 'Upload Proofs',
      },
      {
        id: 'live_webcam',
        title: 'Prototype Webcam & QR Sync',
        description:
          'Check sample printed pouches under a desk camera and verify QR digital metadata parity.',
        actionLabel: 'Open Camera',
      },
      {
        id: 'reports_history',
        title: 'Vendor Compliance Certificates',
        description:
          'Inspect self-audit findings and download PDF compliance reports for retail distribution.',
        actionLabel: 'View My Reports',
      },
    ],
    gatewayFeatureBullets: [
      'Pre-Market Artwork & Label Self-Audit',
      'QR & SI Unit Declaration Validation',
      'Vendor Compliance PDF Certificates',
    ],
  },

  maintainer: {
    role: 'maintainer',
    shortLabel: 'Admin',
    roleHeading: 'Central Standards Administrator',
    accessSummary:
      'National surveillance analytics, rule-set authoring & publishing, audit oversight, and complaint escalation.',
    allowedTabs: ['monitoring', 'history', 'complaints', 'rules'],
    defaultTab: 'monitoring',
    navLabels: {
      monitoring: 'Monitoring',
      history: 'Audit Registry',
      complaints: 'Complaints',
      rules: 'Rules',
    },
    headerCta: { label: 'Manage Rules', tab: 'rules' },
    actions: {
      run_inspection: false,
      view_reports: true,
      adjudicate_review: false,
      delete_analysis: true,
      view_monitoring: true,
      file_complaint: true,
      triage_complaint: true,
      manage_rules: true,
    },
    scopeAnalysesToOwnRole: false,
    inspectPageCopy: {
      title: 'Inspection Workbench Restricted',
      subtitle: 'Central Standards Administrators govern rules and audit national monitoring metrics.',
      submitLabel: 'Run Check',
      capabilitiesHeading: 'Administrator Governance Scope',
    },
    historyPageCopy: {
      title: 'National Compliance Audit Registry',
      subtitle:
        'Audit submitted compliance reports across jurisdictions, inspect evidence, and manage retention',
      newButtonLabel: 'New Inspection',
    },
    monitoringPageCopy: {
      title: 'National Surveillance & Policy Analytics',
      subtitle:
        'Monitor pan-India violation heatmaps, rule failure trends, state summaries, and enforcement alerts',
    },
    complaintsPageCopy: {
      title: 'National Complaint Escalation & Oversight',
      subtitle:
        'Oversee citizen grievance queues, inspect overcharging clusters, and triage escalated tickets',
    },
    featureCards: [
      {
        id: 'monitoring_heatmap',
        title: 'Pan-India Violation Analytics',
        description:
          'Track state compliance rates, top failing statutory rules, and automated hotspot alerts.',
        actionLabel: 'Open Analytics',
      },
      {
        id: 'rule_repository',
        title: 'Versioned Rule Governance',
        description:
          'Draft confidence thresholds, validate LMPC 2011 rule sets, and publish with immutable audit logs.',
        actionLabel: 'Manage Rules',
      },
      {
        id: 'reports_history',
        title: 'National Audit Registry',
        description:
          'Inspect historical enforcement and MSME reports with full retention governance.',
        actionLabel: 'Open Registry',
      },
      {
        id: 'consumer_complaints',
        title: 'Escalated Complaint Oversight',
        description:
          'Review critical overcharging complaints and coordinate multi-state enforcement triage.',
        actionLabel: 'Open Complaints',
      },
    ],
    gatewayFeatureBullets: [
      'LMPC 2011 Rule Authoring & Version Publishing',
      'Pan-India Violation Heatmap & Audit Trail',
      'Escalated Complaint Oversight & Record Retention',
    ],
  },

  public: {
    role: 'public',
    shortLabel: 'Public',
    roleHeading: 'General Public Viewer',
    accessSummary:
      'Read-only access to published product compliance reports plus consumer violation complaint filing and tracking.',
    allowedTabs: ['history', 'complaints'],
    defaultTab: 'history',
    navLabels: {
      history: 'Public Reports',
      complaints: 'File Complaints',
    },
    headerCta: { label: 'File Complaint', tab: 'complaints' },
    actions: {
      run_inspection: false,
      view_reports: true,
      adjudicate_review: false,
      delete_analysis: false,
      view_monitoring: false,
      file_complaint: true,
      triage_complaint: false,
      manage_rules: false,
    },
    scopeAnalysesToOwnRole: false,
    inspectPageCopy: {
      title: 'Screening Restricted',
      subtitle: 'General Public Viewers can inspect compliance reports and file consumer complaints.',
      submitLabel: 'Submit',
      capabilitiesHeading: 'Public Viewer Capabilities',
    },
    historyPageCopy: {
      title: 'Public Product Compliance Reports',
      subtitle:
        'Browse verified packaging compliance reports, inspect label evidence, and report violations',
      newButtonLabel: 'File Complaint',
    },
    monitoringPageCopy: {
      title: 'Monitoring Restricted',
      subtitle: 'Internal enforcement surveillance is restricted to authorized officers.',
    },
    complaintsPageCopy: {
      title: 'Consumer Complaint Portal',
      subtitle:
        'Report MRP overcharging, missing declarations, or tampered dates with photo evidence and track resolution',
    },
    featureCards: [
      {
        id: 'reports_history',
        title: 'Inspect Compliance Reports',
        description:
          'View read-only product screening outcomes, statutory rule findings, label photos, and export PDFs.',
        actionLabel: 'Browse Reports',
      },
      {
        id: 'consumer_complaints',
        title: 'File & Track Complaints',
        description:
          'Submit MRP overcharging or missing-label complaints with store photo evidence and track status.',
        actionLabel: 'File Complaint',
      },
    ],
    gatewayFeatureBullets: [
      'Read-Only Product Compliance Reports & PDF Export',
      'Report Non-Compliant Products Directly from Reports',
      'File Geo-Tagged Consumer Complaints & Track Status',
    ],
  },
};

export function getRoleSpec(role: UserRole): RolePermissionSpec {
  return ROLE_PERMISSIONS[role] ?? ROLE_PERMISSIONS.public;
}

export function getAllowedTabsForRole(role: UserRole): WorkspaceTab[] {
  return getRoleSpec(role).allowedTabs;
}

export function isTabAllowedForRole(role: UserRole, tab: WorkspaceTab): boolean {
  return getRoleSpec(role).allowedTabs.includes(tab);
}

export function getDefaultTabForRole(role: UserRole): WorkspaceTab {
  return getRoleSpec(role).defaultTab;
}

export function canRolePerform(role: UserRole, action: RoleAction): boolean {
  return Boolean(getRoleSpec(role).actions[action]);
}

export function filterAnalysesForRole(
  analyses: AnalysisRecord[],
  role: UserRole
): AnalysisRecord[] {
  const spec = getRoleSpec(role);
  if (!spec.scopeAnalysesToOwnRole) {
    return analyses;
  }
  return analyses.filter((a) => a.role === role);
}

export function parseValidUserRole(raw: unknown): UserRole | null {
  if (
    raw === 'inspector' ||
    raw === 'manufacturer' ||
    raw === 'maintainer' ||
    raw === 'public'
  ) {
    return raw;
  }
  return null;
}
