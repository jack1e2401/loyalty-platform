-- DropForeignKey
ALTER TABLE `ChallengeRewardGrant` DROP FOREIGN KEY `ChallengeRewardGrant_progressId_fkey`;

-- DropIndex
DROP INDEX `ChallengeRewardGrant_progressId_cycle_key` ON `ChallengeRewardGrant`;

-- AlterTable
ALTER TABLE `Challenge` ADD COLUMN `gameCampaignId` INTEGER NULL,
    ADD COLUMN `requireConsecutive` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `rewardMode` ENUM('POINTS', 'GAME_TURNS', 'BOTH') NOT NULL DEFAULT 'POINTS',
    ADD COLUMN `rewardTurns` INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE `ChallengeProgress` ADD COLUMN `lastActivityDate` VARCHAR(10) NULL;

-- AlterTable
ALTER TABLE `ChallengeRewardGrant` ADD COLUMN `milestoneKey` VARCHAR(64) NOT NULL DEFAULT 'FINAL',
    ADD COLUMN `turnsGranted` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `turnsReversed` INTEGER NOT NULL DEFAULT 0,
    MODIFY `earnTransactionId` INTEGER NULL;

-- AlterTable
ALTER TABLE `PointTransaction` MODIFY `source` ENUM('MOCK_PAYMENT', 'VNPAY_IPN', 'MEMBER_REDEMPTION', 'MERCHANT_REFUND', 'MERCHANT_REWARD_CANCELLATION', 'MERCHANT_ADJUSTMENT', 'LEGACY_BACKFILL', 'SYSTEM', 'CHALLENGE_REWARD', 'CHALLENGE_REFUND', 'GAME_PRIZE_REWARD', 'GAME_TURN_EXCHANGE') NOT NULL DEFAULT 'LEGACY_BACKFILL';

-- CreateTable
CREATE TABLE `GameCampaign` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `merchantId` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `rulesHtml` TEXT NULL,
    `gameType` ENUM('LUCKY_WHEEL', 'SCRATCH_CARD', 'GIFT_BOX') NOT NULL DEFAULT 'LUCKY_WHEEL',
    `status` ENUM('DRAFT', 'TESTING', 'ACTIVE', 'PAUSED', 'ENDED') NOT NULL DEFAULT 'DRAFT',
    `probabilityMode` ENUM('BY_REMAINING_STOCK', 'BY_WEIGHT') NOT NULL DEFAULT 'BY_WEIGHT',
    `startsAt` DATETIME(3) NOT NULL,
    `endsAt` DATETIME(3) NOT NULL,
    `isFeatured` BOOLEAN NOT NULL DEFAULT false,
    `initialFreeTurns` INTEGER NOT NULL DEFAULT 0,
    `dailyFreeTurns` INTEGER NOT NULL DEFAULT 0,
    `maxPlaysPerDay` INTEGER NULL,
    `turnPointCost` INTEGER NULL,
    `maxPointExchangePerDay` INTEGER NULL,
    `pityThreshold` INTEGER NULL,
    `floatingButtonEnabled` BOOLEAN NOT NULL DEFAULT false,
    `floatingButtonPosition` ENUM('LEFT', 'RIGHT') NOT NULL DEFAULT 'RIGHT',
    `floatingButtonLabel` VARCHAR(80) NULL,
    `themeConfig` JSON NULL,
    `activatedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `GameCampaign_merchantId_status_startsAt_endsAt_idx`(`merchantId`, `status`, `startsAt`, `endsAt`),
    INDEX `GameCampaign_merchantId_isFeatured_idx`(`merchantId`, `isFeatured`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GamePrize` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `campaignId` INTEGER NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `label` VARCHAR(120) NOT NULL,
    `colorHex` VARCHAR(16) NOT NULL DEFAULT '#E11D48',
    `imageUrl` VARCHAR(500) NULL,
    `prizeType` ENUM('POINTS', 'VOUCHER', 'REWARD', 'NO_PRIZE') NOT NULL,
    `pointsAmount` DECIMAL(38, 12) NULL,
    `loyaltyRewardId` INTEGER NULL,
    `weight` INTEGER NOT NULL DEFAULT 0,
    `virtualStock` INTEGER NULL,
    `maxAwards` INTEGER NULL,
    `awardedCount` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `GamePrize_campaignId_sortOrder_idx`(`campaignId`, `sortOrder`),
    INDEX `GamePrize_loyaltyRewardId_idx`(`loyaltyRewardId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GameTurnWallet` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `membershipId` INTEGER NOT NULL,
    `campaignId` INTEGER NOT NULL,
    `availableTurns` INTEGER NOT NULL DEFAULT 0,
    `consecutiveMisses` INTEGER NOT NULL DEFAULT 0,
    `lifetimeGranted` INTEGER NOT NULL DEFAULT 0,
    `lifetimeUsed` INTEGER NOT NULL DEFAULT 0,
    `lifetimeRevoked` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `GameTurnWallet_campaignId_idx`(`campaignId`),
    UNIQUE INDEX `GameTurnWallet_membershipId_campaignId_key`(`membershipId`, `campaignId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GameTurnTransaction` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `walletId` INTEGER NOT NULL,
    `type` ENUM('INITIAL_FREE', 'DAILY_FREE', 'CHALLENGE_GRANT', 'CHALLENGE_REVOKE', 'POINTS_EXCHANGE', 'PLAY_SPEND', 'REWARD_CANCEL_REFUND') NOT NULL,
    `delta` INTEGER NOT NULL,
    `balanceAfter` INTEGER NOT NULL,
    `reason` VARCHAR(255) NOT NULL,
    `eventKey` VARCHAR(191) NOT NULL,
    `challengeGrantId` INTEGER NULL,
    `pointTransactionId` INTEGER NULL,
    `playLogId` INTEGER NULL,
    `memberRewardId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `GameTurnTransaction_eventKey_key`(`eventKey`),
    INDEX `GameTurnTransaction_walletId_createdAt_idx`(`walletId`, `createdAt`),
    INDEX `GameTurnTransaction_challengeGrantId_idx`(`challengeGrantId`),
    INDEX `GameTurnTransaction_pointTransactionId_idx`(`pointTransactionId`),
    INDEX `GameTurnTransaction_playLogId_idx`(`playLogId`),
    INDEX `GameTurnTransaction_memberRewardId_idx`(`memberRewardId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `GamePlayLog` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `campaignId` INTEGER NOT NULL,
    `membershipId` INTEGER NOT NULL,
    `prizeId` INTEGER NOT NULL,
    `idempotencyKey` VARCHAR(128) NOT NULL,
    `prizeTypeSnapshot` ENUM('POINTS', 'VOUCHER', 'REWARD', 'NO_PRIZE') NOT NULL,
    `prizeLabelSnapshot` VARCHAR(120) NOT NULL,
    `pointsAwarded` DECIMAL(38, 12) NULL,
    `memberRewardId` INTEGER NULL,
    `wasPityTriggered` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `GamePlayLog_memberRewardId_key`(`memberRewardId`),
    INDEX `GamePlayLog_campaignId_createdAt_idx`(`campaignId`, `createdAt`),
    INDEX `GamePlayLog_membershipId_campaignId_createdAt_idx`(`membershipId`, `campaignId`, `createdAt`),
    INDEX `GamePlayLog_prizeId_idx`(`prizeId`),
    UNIQUE INDEX `GamePlayLog_membershipId_campaignId_idempotencyKey_key`(`membershipId`, `campaignId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Challenge_gameCampaignId_idx` ON `Challenge`(`gameCampaignId`);

-- CreateIndex
CREATE UNIQUE INDEX `ChallengeRewardGrant_progressId_milestoneKey_cycle_key` ON `ChallengeRewardGrant`(`progressId`, `milestoneKey`, `cycle`);

-- AddForeignKey
ALTER TABLE `ChallengeRewardGrant` ADD CONSTRAINT `ChallengeRewardGrant_progressId_fkey` FOREIGN KEY (`progressId`) REFERENCES `ChallengeProgress`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Challenge` ADD CONSTRAINT `Challenge_gameCampaignId_fkey` FOREIGN KEY (`gameCampaignId`) REFERENCES `GameCampaign`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GameCampaign` ADD CONSTRAINT `GameCampaign_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GamePrize` ADD CONSTRAINT `GamePrize_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `GameCampaign`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GamePrize` ADD CONSTRAINT `GamePrize_loyaltyRewardId_fkey` FOREIGN KEY (`loyaltyRewardId`) REFERENCES `LoyaltyReward`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GameTurnWallet` ADD CONSTRAINT `GameTurnWallet_membershipId_fkey` FOREIGN KEY (`membershipId`) REFERENCES `MerchantMembership`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GameTurnWallet` ADD CONSTRAINT `GameTurnWallet_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `GameCampaign`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GameTurnTransaction` ADD CONSTRAINT `GameTurnTransaction_walletId_fkey` FOREIGN KEY (`walletId`) REFERENCES `GameTurnWallet`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GameTurnTransaction` ADD CONSTRAINT `GameTurnTransaction_challengeGrantId_fkey` FOREIGN KEY (`challengeGrantId`) REFERENCES `ChallengeRewardGrant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GameTurnTransaction` ADD CONSTRAINT `GameTurnTransaction_pointTransactionId_fkey` FOREIGN KEY (`pointTransactionId`) REFERENCES `PointTransaction`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GameTurnTransaction` ADD CONSTRAINT `GameTurnTransaction_playLogId_fkey` FOREIGN KEY (`playLogId`) REFERENCES `GamePlayLog`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GameTurnTransaction` ADD CONSTRAINT `GameTurnTransaction_memberRewardId_fkey` FOREIGN KEY (`memberRewardId`) REFERENCES `MemberReward`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GamePlayLog` ADD CONSTRAINT `GamePlayLog_campaignId_fkey` FOREIGN KEY (`campaignId`) REFERENCES `GameCampaign`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GamePlayLog` ADD CONSTRAINT `GamePlayLog_membershipId_fkey` FOREIGN KEY (`membershipId`) REFERENCES `MerchantMembership`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GamePlayLog` ADD CONSTRAINT `GamePlayLog_prizeId_fkey` FOREIGN KEY (`prizeId`) REFERENCES `GamePrize`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `GamePlayLog` ADD CONSTRAINT `GamePlayLog_memberRewardId_fkey` FOREIGN KEY (`memberRewardId`) REFERENCES `MemberReward`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

