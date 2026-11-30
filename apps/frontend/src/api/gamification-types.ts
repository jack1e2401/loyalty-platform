export type GameType = "LUCKY_WHEEL" | "SCRATCH_CARD" | "GIFT_BOX";
export type GameCampaignStatus = "DRAFT" | "TESTING" | "ACTIVE" | "PAUSED" | "ENDED";
export type GameProbabilityMode = "BY_WEIGHT" | "BY_REMAINING_STOCK";
export type GameFloatingPosition = "LEFT" | "RIGHT";
export type GamePrizeType = "POINTS" | "VOUCHER" | "REWARD" | "NO_PRIZE";

export interface GameThemeConfig {
  primaryColor?: string;
  bannerImageUrl?: string | null;
  floatingIconUrl?: string | null;
}

export interface GamePrizeDto {
  id: number;
  campaignId: number;
  sortOrder: number;
  label: string;
  colorHex: string;
  imageUrl: string | null;
  prizeType: GamePrizeType;
  pointsAmount: string | null;
  loyaltyRewardId: number | null;
  loyaltyReward?: {
    id: number;
    title: string;
    type: string;
    pointsCost: string;
  } | null;
  weight: number;
  virtualStock: number | null;
  maxAwards: number | null;
  awardedCount: number;
}

export interface GameCampaignDto {
  id: number;
  merchantId: number;
  title: string;
  description: string | null;
  rulesHtml: string | null;
  gameType: GameType;
  status: GameCampaignStatus;
  effectiveStatus: GameCampaignStatus;
  probabilityMode: GameProbabilityMode;
  initialFreeTurns: number;
  dailyFreeTurns: number;
  maxPlaysPerDay: number | null;
  turnPointCost: number | null;
  maxPointExchangePerDay: number | null;
  pityThreshold: number | null;
  floatingButtonEnabled: boolean;
  floatingButtonPosition: GameFloatingPosition;
  floatingButtonLabel: string | null;
  themeConfig: GameThemeConfig | null;
  isFeatured: boolean;
  startsAt: string;
  endsAt: string;
  activatedAt: string | null;
  lockedFields: boolean;
  prizeCount: number;
  playCount: number;
  prizes?: GamePrizeDto[];
  createdAt: string;
  updatedAt: string;
}

export interface GameCampaignInput {
  title: string;
  description?: string | null;
  rulesHtml?: string | null;
  gameType: GameType;
  probabilityMode: GameProbabilityMode;
  initialFreeTurns: number;
  dailyFreeTurns: number;
  maxPlaysPerDay?: number | null;
  turnPointCost?: number | null;
  maxPointExchangePerDay?: number | null;
  pityThreshold?: number | null;
  floatingButtonEnabled: boolean;
  floatingButtonPosition: GameFloatingPosition;
  floatingButtonLabel?: string | null;
  themeConfig?: GameThemeConfig;
  isFeatured: boolean;
  startsAt: string;
  endsAt: string;
}

export interface GamePrizeInput {
  id?: number;
  sortOrder: number;
  label: string;
  colorHex: string;
  imageUrl?: string | null;
  prizeType: GamePrizeType;
  pointsAmount?: string | null;
  loyaltyRewardId?: number | null;
  weight: number;
  virtualStock?: number | null;
  maxAwards?: number | null;
}

export interface GamePagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface GamePlayLogDto {
  id: number;
  prizeId: number;
  prizeLabel: string;
  prizeType: GamePrizeType;
  prizeImageUrl?: string | null;
  pointsAwarded: string | null;
  memberRewardId: number | null;
  wasPityTriggered: boolean;
  memberName?: string;
  memberEmail?: string;
  createdAt: string;
}

export interface MemberGameStateResponse {
  merchant: { id: number; name: string; slug: string };
  campaign: GameCampaignDto;
  wallet: {
    availableTurns: number;
    lifetimeGranted: number;
    lifetimeUsed: number;
    consecutiveMisses: number;
    paidTurnsBoughtToday: number;
  };
  pointsBalance: string;
}

export interface PlayGameResponse {
  playLogId: number;
  campaignId: number;
  prizeId: number;
  prizeType: GamePrizeType;
  prizeLabel: string;
  pointsAwarded: string | null;
  memberRewardId: number | null;
  wasPityTriggered: boolean;
  availableTurns: number;
  consecutiveMisses: number;
}

export interface ExchangeTurnsResponse {
  turnsAdded: number;
  pointsSpent: string;
  availableTurns: number;
  pointsBalanceAfter: string;
}
