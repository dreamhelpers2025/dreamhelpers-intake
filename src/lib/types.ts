export type Segment = 'vet' | 'insurance' | 'shopify' | 'other';

export interface IntakeResponse {
  // Metadata
  clientName: string;
  segment: Segment;
  submittedAt: string;

  // Section A — About your business
  businessName: string;
  yearsRunning: string;
  revenueBand: string;
  employees: string;
  buyer: string;
  description: string;

  // Section B — Operations today
  hoursByCategory: {
    customerFacing: string;
    serviceDelivery: string;
    operations: string;
    marketing: string;
    finance: string;
    strategy: string;
    other: string;
  };
  workflowEatingMostTime: string;
  thingMeaningToFix: string;
  workingHours: string;

  // Section C — Tool stack (universal subset)
  website: string;
  paymentProcessor: string;
  emailTool: string;
  customerTracking: string;
  monthlySoftware: string;
  hatedTools: string;

  // Section C variants (segment-specific)
  vetPims?: string;
  vetPracticeManager?: string;
  vetAssociation?: string;
  vetPeContact?: string;
  insAms?: string;
  insAssociation?: string;
  insCarriers?: string;
  insAggregator?: string;
  shopPlan?: string;
  shopSidekick?: string;
  shopKlaviyo?: string;
  shopHelpdesk?: string;
  shopCfsb?: string;
  shopVa?: string;

  // Section D — Touch points (universal subset)
  customerCount: string;
  topReachReasons: string;
  channelMix: string;
  responseTime: string;
  delegationLevel: string;

  // Section D variants
  vetAppointments?: string;
  vetMissedCalls?: string;
  insRenewals?: string;
  insCertificates?: string;
  insXdates?: string;
  shopOrders?: string;
  shopRefundRate?: string;
  shopRepeatRate?: string;

  // Section E — Money flow
  revenueMix: string;
  unpaidOrUnderpriced: string;
  recentBestMonths: string;
  biggestRevenueLever: string;

  // Section F — AI / automation
  aiToolsUsed: string;
  alreadyAutomated: string;
  firstThingToAutomate: string;
  neverLetAi: string;

  // Section G — Constraints
  regulated: string;
  budgetReality: string;
  exitPlanning: string;
  successDefinition: string;

  // Section H — Other segment (custom) — only for 'other'
  otherCustomNotes?: string;

  // Uploaded files (referenced by storage path)
  uploadedFilePaths: string[];
}

export interface IntakeFormState extends Partial<IntakeResponse> {
  segment: Segment;
  clientName: string;
}
