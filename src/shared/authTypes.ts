import type { UserRole } from './types';

export interface RoleDirectionOfUse {
  roleTitle: string;
  statutoryBasis: string;
  realWorldPersona: string;
  operationalMandate: string;
  responsibilities: string[];
  workflowSteps: Array<{
    step: number;
    title: string;
    description: string;
  }>;
  legalPowersOrDuties: string[];
  prohibitedOrRestrictedActions: string[];
}

export interface UserIdentity {
  id: string;
  role: UserRole;
  fullName: string;
  designation: string;
  departmentOrCompany: string;
  employeeOrRegId: string;
  email: string;
  passwordHash: string; // for verification
  jurisdictionOrZone: string;
  avatarInitials: string;
  badgeLabel: string;
  badgeTone: 'blue' | 'emerald' | 'amber';
  authorizedScopes: string[];
  directionOfUse: RoleDirectionOfUse;
}

export const REAL_IDENTITIES: Record<UserRole, UserIdentity> = {
  inspector: {
    id: 'USR-INSP-01',
    role: 'inspector',
    fullName: 'Inspector Rajesh Sharma',
    designation: 'Senior Inspector of Legal Metrology & Enforcement Officer',
    departmentOrCompany: 'Department of Consumer Affairs, Legal Metrology Wing (Govt. of India)',
    employeeOrRegId: 'LMO-GOI-2024-8842',
    email: 'inspector.rajesh@metrology.gov.in',
    passwordHash: 'Inspector@2026',
    jurisdictionOrZone: 'West Zone (Maharashtra & Madhya Pradesh State Circle)',
    avatarInitials: 'RS',
    badgeLabel: 'Gazetted Enforcement Officer',
    badgeTone: 'blue',
    authorizedScopes: [
      'statutory_inspection:execute',
      'seizure_report:generate',
      'non_compliance_notice:issue',
      'unverified_review:adjudicate',
      'consumer_complaints:triage',
      'geo_surveillance:access',
    ],
    directionOfUse: {
      roleTitle: 'Legal Metrology Enforcement Officer / Inspector',
      statutoryBasis:
        'Legal Metrology Act, 2009 (Sections 15, 18, 36) & Packaged Commodities Rules, 2011 (Rule 6).',
      realWorldPersona:
        'Authorized field officer conducting on-site retail, wholesale, and warehouse market inspections to protect Indian consumers from misleading packaging, deceptive labeling, and statutory declaration omissions.',
      operationalMandate:
        'Screen packaged commodities entering commercial circulation. Confirm mandatory declarations under Rule 6 (MRP, Net Qty with SI units, MFD/Use By, Consumer Care, Manufacturer details, and Country of Origin). Flag deceptive slack packaging, price tampering, and QR code discrepancies.',
      responsibilities: [
        'Capture or upload multi-sided imagery of suspect packages from retail shelves or supply hubs.',
        'Review AI perception bounding boxes and evaluate statutory pass/fail determinations.',
        'Adjudicate UNVERIFIED or low-confidence screenings with official human officer discretion.',
        'Investigate MRP overcharging complaints and cross-verify printed labels against digital QR payloads.',
        'Export and sign formal, tamper-evident inspection certificates for legal evidence in compounding or court proceedings.',
      ],
      workflowSteps: [
        {
          step: 1,
          title: 'Capture or Ingest Suspect Package',
          description:
            'Use the live webcam scanner or upload up to 6 package faces (Front, Back Declarations, Side Pricing, Bottom Batch). Verify all statutory text panels are legible.',
        },
        {
          step: 2,
          title: 'Run Deterministic Compliance Pipeline',
          description:
            'Trigger automated screening. The deterministic engine evaluates each declaration strictly against LMPC 2011 & FSSAI Display rules.',
        },
        {
          step: 3,
          title: 'Cross-Verify QR Code Digital Ground Truth',
          description:
            'Decode printed QR code to detect any discrepancy between physical print (e.g. ₹40.00) and digital pricing (e.g. ₹45.00) under the LMPC 2024 Digital Amendment.',
        },
        {
          step: 4,
          title: 'Adjudicate & Export Statutory Notice',
          description:
            'If non-compliance is confirmed, export the formal court-admissible PDF inspection report with timestamp, GPS coordinates, and clause citations for legal notice.',
        },
      ],
      legalPowersOrDuties: [
        'Power to enter retail premises, inspect commercial pre-packaged goods, and request sample stock.',
        'Power to issue statutory compounding summons under Section 48 of the Legal Metrology Act.',
        'Authority to order immediate stop-sale on packages missing mandatory consumer care or MRP declarations.',
      ],
      prohibitedOrRestrictedActions: [
        'Inspectors cannot modify baseline regulatory rules or change threshold parameters.',
        'Must not delete historical inspection audit trails or omit photographic evidence.',
      ],
    },
  },

  manufacturer: {
    id: 'USR-MFG-02',
    role: 'manufacturer',
    fullName: 'Priya Nair',
    designation: 'Head of Quality Assurance & Packaging Regulatory Affairs',
    departmentOrCompany: 'Sahyadri Food & Beverage Crafts Pvt. Ltd. (MSME)',
    employeeOrRegId: 'UDYAM-MH-26-0038914 · FSSAI Lic. 10014022027110',
    email: 'compliance@sahyadricrafts.in',
    passwordHash: 'MSMECompliance#26',
    jurisdictionOrZone: 'Manufacturing Units: Pune (Hadapsar) & Indore Industrial Area',
    avatarInitials: 'PN',
    badgeLabel: 'Verified MSME Packaging QA Lead',
    badgeTone: 'emerald',
    authorizedScopes: [
      'pre_market_proof:verify',
      'packaging_artwork:upload',
      'qr_integrity:test',
      'self_audit_certificate:generate',
      'bilingual_label:check',
    ],
    directionOfUse: {
      roleTitle: 'Packaged Goods Manufacturer & MSME Packaging QA Lead',
      statutoryBasis:
        'Compliance under Section 18 of Legal Metrology Act, 2009 & Rule 6 of LMPC Rules, 2011.',
      realWorldPersona:
        'Industry packaging quality lead or MSME business owner responsible for certifying packaging artwork, cylinder proofs, and print batches prior to market dispatch to prevent costly product seizures, recall notices, or fines.',
      operationalMandate:
        'Pre-flight packaging proofs and digital artwork before committing to high-volume cylinder printing. Ensure mandatory bilingual declarations (Hindi + English), proper SI metric unit symbols, accurate Unit Sale Price calculations, and synchronized digital QR payloads.',
      responsibilities: [
        'Pre-screen package label artwork files before starting commercial printing runs.',
        'Verify that MRP includes the compulsory phrase "(Inclusive of all taxes)" in English or Hindi.',
        'Confirm net quantity is stated in standard SI metric units (g, kg, ml, l) without prohibited symbols.',
        'Ensure the 14-digit FSSAI license is positioned beside the FSSAI logo, not buried in ingredients.',
        'Generate pre-market compliance certificates for retail distributors and e-commerce platforms.',
      ],
      workflowSteps: [
        {
          step: 1,
          title: 'Upload Pre-Market Packaging Artwork',
          description:
            'Upload front and back label proofs (PDF/PNG/JPEG) of upcoming product batches before print fabrication.',
        },
        {
          step: 2,
          title: 'Run Self-Certification Audit',
          description:
            'Execute the rule screening to inspect USP per gram/ml, font height thresholds, and consumer care phone/email.',
        },
        {
          step: 3,
          title: 'Verify QR Code Payload Alignment',
          description:
            'Test the dynamic digital QR code to ensure digital declarations match the physical artwork exactly.',
        },
        {
          step: 4,
          title: 'Download Vendor Compliance Certificate',
          description:
            'Download the verified compliance report to present to retail chains (e.g. Reliance, D-Mart, Blinkit) as proof of compliance.',
        },
      ],
      legalPowersOrDuties: [
        'Right to self-audit and correct packaging proofs before commercial dispatch.',
        'Duty to ensure pre-printed labels maintain strict legal declaration veracity under Rule 6.',
      ],
      prohibitedOrRestrictedActions: [
        'Manufacturers cannot alter government statutory rules or modify enforcement complaint logs.',
        'Cannot override officer enforcement decisions or delete seized inspection records.',
      ],
    },
  },

  maintainer: {
    id: 'USR-ADMIN-03',
    role: 'maintainer',
    fullName: 'Dr. Ananya Verma',
    designation: 'Chief Director of Standards & Legal Metrology Policy',
    departmentOrCompany: 'Central Legal Metrology Division & Bureau of Indian Standards (BIS)',
    employeeOrRegId: 'DOCA-ND-DIR-049',
    email: 'director.standards@consumeraffairs.nic.in',
    passwordHash: 'StandardsAdmin*2026',
    jurisdictionOrZone: 'National Directorate, Krishi Bhawan, New Delhi',
    avatarInitials: 'AV',
    badgeLabel: 'Central Standards Administrator',
    badgeTone: 'amber',
    authorizedScopes: [
      'regulatory_rules:author',
      'regulatory_rules:publish',
      'rule_version:archive',
      'audit_trail:monitor',
      'macro_metrics:analyze',
      'system_configuration:manage',
    ],
    directionOfUse: {
      roleTitle: 'Central Rule Maintainer & Legal Metrology Administrator',
      statutoryBasis:
        'Powers conferred under Section 52 of Legal Metrology Act, 2009 to gazette rules and prescribe packaging standards.',
      realWorldPersona:
        'Senior policy officer and standards architect at the Central Ministry of Consumer Affairs responsible for publishing, gazetting, and revising national packaging regulations, monitoring nationwide compliance metrics, and maintaining the deterministic rule engine.',
      operationalMandate:
        'Maintain the digital codification of Legal Metrology, FSSAI Display, and Bureau of Indian Standards rules. Promulgate new versioned rule sets (e.g., LMPC-2011-V1.2.0) with complete legislative audit trails, monitor systemic violation hotspots across Indian states, and ensure regulatory transparency.',
      responsibilities: [
        'Author, review, and publish new statutory rule definitions when government gazettes amendments.',
        'Manage active and archived rule set versions with cryptographic change tracking.',
        'Inspect system-wide audit events to ensure officers follow due process during enforcement.',
        'Analyze nationwide violation heatmaps to identify recurring non-compliant packaging categories and guide policy.',
      ],
      workflowSteps: [
        {
          step: 1,
          title: 'Review Regulatory Amendments',
          description:
            'Analyze new gazette notifications from the Ministry of Consumer Affairs or FSSAI.',
        },
        {
          step: 2,
          title: 'Draft & Test Rule Set Version',
          description:
            'Configure rule parameters (e.g. QR code mandate thresholds, imported goods origin requirements) in draft mode.',
        },
        {
          step: 3,
          title: 'Publish Rule Set to Live Registry',
          description:
            'Promulgate the new version to all enforcement officers and manufacturers with a signed audit event.',
        },
        {
          step: 4,
          title: 'Monitor National Enforcement & Heatmaps',
          description:
            'Track regional violation hotspots across cities to allocate enforcement resources and identify repeat offender brands.',
        },
      ],
      legalPowersOrDuties: [
        'Authority to activate or archive regulatory rule versions governing automated screening.',
        'Supervisory oversight across all municipal, state, and central inspection activities.',
      ],
      prohibitedOrRestrictedActions: [
        'Cannot tamper with immutable audit logs or conceal verified statutory violations.',
      ],
    },
  },
};

const SESSION_STORAGE_KEY = 'labelsure_auth_session';

export function getStoredSession(): UserIdentity | null {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserIdentity>;
    if (parsed.role && REAL_IDENTITIES[parsed.role]) {
      return REAL_IDENTITIES[parsed.role];
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveSession(identity: UserIdentity): void {
  try {
    localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        id: identity.id,
        role: identity.role,
        email: identity.email,
        loggedInAt: new Date().toISOString(),
      })
    );
  } catch {
    // ignore
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function validateCredentials(
  email: string,
  password: string
): { success: boolean; identity?: UserIdentity; error?: string } {
  const cleanEmail = email.trim().toLowerCase();
  const identity = Object.values(REAL_IDENTITIES).find(
    (u) => u.email.toLowerCase() === cleanEmail
  );

  if (!identity) {
    return {
      success: false,
      error: 'Unrecognized credentials. Please select one of the registered official identities below.',
    };
  }

  if (identity.passwordHash !== password) {
    return {
      success: false,
      error: 'Incorrect password for this official identity. (Click "Show Demo Passwords" below for instant access).',
    };
  }

  return { success: true, identity };
}
