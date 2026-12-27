export type UserRole = 'ANALYST' | 'BROKER';

export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  brokerageId: string | null;
}

export interface Policy {
  id: string;
  groupId: string;
  policyStart: string;
  policyEnd: string;
  specificDeductible: string;
}

export interface EmployerGroup {
  id: string;
  name: string;
  brokerageId: string | null;
  policies: Policy[];
  _count?: {
    members: number;
    alerts: number;
    claimUploads?: number;
  };
}

export interface MemberRecord {
  id: string;
  groupId: string;
  memberCode: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  relationship: string;
  group: { id: string; name: string };
  lasers: Array<{ policyId: string; specificDeductible: string }>;
}

export interface RankedMemberSpend {
  memberId: string;
  memberCode: string;
  memberName: string;
  groupId: string;
  groupName: string;
  policyId: string;
  policyStart: string;
  policyEnd: string;
  deductible: string;
  isLasered: boolean;
  spend: string;
  percentUsed: number;
  excess: string;
}

export interface SpendSummary {
  groupCount: number;
  memberCount: number;
  claimCount: number;
  openAlertCount: number;
  totalSpend: string;
  totalExcess: string;
  groupSpend: Array<{ groupId: string; groupName: string; spend: number }>;
  topMembers: RankedMemberSpend[];
}

export interface FailedClaimRowItem {
  id?: string;
  rowNumber: number;
  reason: string;
  rawRow: Record<string, unknown>;
}

export interface UploadClaimResult {
  uploadId: string;
  groupId: string;
  fileName: string;
  tpaFormat: string;
  status: string;
  totalRows: number;
  successfulRows: number;
  failedRows: number;
  alertsRaised: number;
  failures: FailedClaimRowItem[];
}

export interface ClaimUploadRecord {
  id: string;
  groupId: string;
  fileName: string;
  tpaFormat: 'TPA_ONE' | 'TPA_TWO';
  status: 'PENDING' | 'COMPLETED' | 'COMPLETED_WITH_ERRORS' | 'FAILED';
  totalRows: number;
  successfulRows: number;
  failedRows: number;
  createdAt: string;
  group: { id: string; name: string };
  uploadedBy: { id: string; email: string; fullName: string };
  failedClaimRows?: FailedClaimRowItem[];
}

export type AlertThreshold = 'PCT_50' | 'PCT_75' | 'PCT_100';
export type AlertStatus = 'OPEN' | 'ACKNOWLEDGED';

export interface AlertRecord {
  id: string;
  groupId: string;
  memberId: string;
  policyId: string;
  threshold: AlertThreshold;
  spendAtTrigger: string;
  deductibleAtTrigger: string;
  status: AlertStatus;
  createdAt: string;
  group: { id: string; name: string };
  member: {
    id: string;
    memberCode: string;
    firstName: string;
    lastName: string;
  };
  policy: { id: string; policyStart: string; policyEnd: string };
  acknowledgement: {
    id: string;
    note: string;
    createdAt: string;
    acknowledgedBy: { id: string; email: string; fullName: string };
  } | null;
}
