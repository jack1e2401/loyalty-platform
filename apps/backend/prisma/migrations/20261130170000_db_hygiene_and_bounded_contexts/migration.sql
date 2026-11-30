-- 1. Create shared Platform IdempotencyRecord and migrate existing records
CREATE TABLE `IdempotencyRecord` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `scope` ENUM('ORDER_CREATE', 'REWARD_REDEEM', 'GAME_PLAY', 'GAME_TURN_EXCHANGE') NOT NULL,
    `merchantId` INTEGER NOT NULL DEFAULT 0,
    `actorId` INTEGER NOT NULL,
    `route` VARCHAR(191) NULL,
    `idempotencyKey` VARCHAR(128) NOT NULL,
    `requestHash` CHAR(64) NOT NULL,
    `resourceType` VARCHAR(64) NOT NULL,
    `resourceId` INTEGER NOT NULL,
    `responsePayload` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `IdempotencyRecord_actorId_createdAt_idx`(`actorId`, `createdAt`),
    INDEX `IdempotencyRecord_resourceType_resourceId_idx`(`resourceType`, `resourceId`),
    UNIQUE INDEX `IdempotencyRecord_scope_merchantId_actorId_idempotencyKey_key`(`scope`, `merchantId`, `actorId`, `idempotencyKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `IdempotencyRecord` (
    `scope`, `merchantId`, `actorId`, `route`, `idempotencyKey`, `requestHash`, `resourceType`, `resourceId`, `createdAt`, `updatedAt`
)
SELECT
    'ORDER_CREATE',
    `merchantId`,
    `memberId`,
    '/api/orders',
    `idempotencyKey`,
    `payloadHash`,
    'ORDER',
    `orderId`,
    `createdAt`,
    `createdAt`
FROM `OrderRequest`;

INSERT INTO `IdempotencyRecord` (
    `scope`, `merchantId`, `actorId`, `route`, `idempotencyKey`, `requestHash`, `resourceType`, `resourceId`, `createdAt`, `updatedAt`
)
SELECT
    'REWARD_REDEEM',
    COALESCE(vd.`merchantId`, 0),
    ri.`memberId`,
    ri.`route`,
    ri.`idempotencyKey`,
    ri.`requestHash`,
    'MEMBER_REWARD',
    ri.`voucherId`,
    ri.`createdAt`,
    ri.`updatedAt`
FROM `RedemptionIdempotency` ri
LEFT JOIN `VoucherDefinition` vd ON vd.`id` = ri.`definitionId`;

-- 2. Drop legacy idempotency tables
ALTER TABLE `OrderRequest` DROP FOREIGN KEY `OrderRequest_memberId_fkey`;
ALTER TABLE `OrderRequest` DROP FOREIGN KEY `OrderRequest_merchantId_fkey`;
ALTER TABLE `OrderRequest` DROP FOREIGN KEY `OrderRequest_orderId_fkey`;
DROP TABLE `OrderRequest`;
DROP TABLE `RedemptionIdempotency`;

-- 3. Drop ForeignKeys referencing tables/columns to be renamed
ALTER TABLE `ChallengeProgressEntry` DROP FOREIGN KEY `ChallengeProgressEntry_activityId_fkey`;
ALTER TABLE `InventoryBalance` DROP FOREIGN KEY `InventoryBalance_voucherDefinitionId_fkey`;
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_memberVoucherId_fkey`;
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_voucherDefinitionId_fkey`;
ALTER TABLE `MemberActivity` DROP FOREIGN KEY `MemberActivity_membershipId_fkey`;
ALTER TABLE `MemberActivity` DROP FOREIGN KEY `MemberActivity_orderId_fkey`;
ALTER TABLE `MemberVoucher` DROP FOREIGN KEY `MemberVoucher_cancelledById_fkey`;
ALTER TABLE `MemberVoucher` DROP FOREIGN KEY `MemberVoucher_definitionId_fkey`;
ALTER TABLE `MemberVoucher` DROP FOREIGN KEY `MemberVoucher_fulfilledAtBranchId_fkey`;
ALTER TABLE `MemberVoucher` DROP FOREIGN KEY `MemberVoucher_fulfilledById_fkey`;
ALTER TABLE `MemberVoucher` DROP FOREIGN KEY `MemberVoucher_membershipId_fkey`;
ALTER TABLE `MemberVoucher` DROP FOREIGN KEY `MemberVoucher_rewardProductIdSnapshot_fkey`;
ALTER TABLE `Order` DROP FOREIGN KEY `Order_voucherId_fkey`;
ALTER TABLE `PointTransaction` DROP FOREIGN KEY `PointTransaction_memberVoucherId_fkey`;
ALTER TABLE `RefundOrder` DROP FOREIGN KEY `RefundOrder_orderId_fkey`;
ALTER TABLE `RefundOrder` DROP FOREIGN KEY `RefundOrder_requestedById_fkey`;
ALTER TABLE `Reservation` DROP FOREIGN KEY `Reservation_orderId_fkey`;
ALTER TABLE `Reservation` DROP FOREIGN KEY `Reservation_voucherId_fkey`;
ALTER TABLE `VoucherDefinition` DROP FOREIGN KEY `VoucherDefinition_merchantId_fkey`;
ALTER TABLE `VoucherDefinition` DROP FOREIGN KEY `VoucherDefinition_rewardProductId_fkey`;

-- 4. Rename Tables (preserving all data)
RENAME TABLE `VoucherDefinition` TO `LoyaltyReward`;
RENAME TABLE `MemberVoucher` TO `MemberReward`;
RENAME TABLE `Reservation` TO `OrderRewardReservation`;
RENAME TABLE `RefundOrder` TO `RefundTransaction`;
RENAME TABLE `MemberActivity` TO `EngagementActivity`;

-- 5. Rename columns and indexes (preserving all data)
DROP INDEX `InventoryBalance_voucherDefinitionId_key` ON `InventoryBalance`;
ALTER TABLE `InventoryBalance` CHANGE COLUMN `voucherDefinitionId` `loyaltyRewardId` INTEGER NULL;
CREATE UNIQUE INDEX `InventoryBalance_loyaltyRewardId_key` ON `InventoryBalance`(`loyaltyRewardId`);

DROP INDEX `InventoryMovement_memberVoucherId_idx` ON `InventoryMovement`;
DROP INDEX `InventoryMovement_voucherDefinitionId_createdAt_idx` ON `InventoryMovement`;
ALTER TABLE `InventoryMovement`
    CHANGE COLUMN `voucherDefinitionId` `loyaltyRewardId` INTEGER NULL,
    CHANGE COLUMN `memberVoucherId` `memberRewardId` INTEGER NULL;
CREATE INDEX `InventoryMovement_loyaltyRewardId_createdAt_idx` ON `InventoryMovement`(`loyaltyRewardId`, `createdAt`);
CREATE INDEX `InventoryMovement_memberRewardId_idx` ON `InventoryMovement`(`memberRewardId`);

DROP INDEX `Order_voucherId_idx` ON `Order`;
ALTER TABLE `Order` CHANGE COLUMN `voucherId` `memberRewardId` INTEGER NULL;
CREATE INDEX `Order_memberRewardId_idx` ON `Order`(`memberRewardId`);

DROP INDEX `PointTransaction_memberVoucherId_idx` ON `PointTransaction`;
ALTER TABLE `PointTransaction` CHANGE COLUMN `memberVoucherId` `memberRewardId` INTEGER NULL;
CREATE INDEX `PointTransaction_memberRewardId_idx` ON `PointTransaction`(`memberRewardId`);

ALTER TABLE `LoyaltyReward` RENAME INDEX `VoucherDefinition_merchantId_type_isActive_idx` TO `LoyaltyReward_merchantId_type_isActive_idx`;
ALTER TABLE `LoyaltyReward` RENAME INDEX `VoucherDefinition_rewardProductId_idx` TO `LoyaltyReward_rewardProductId_idx`;

ALTER TABLE `MemberReward` CHANGE COLUMN `definitionId` `rewardId` INTEGER NOT NULL;
ALTER TABLE `MemberReward` RENAME INDEX `MemberVoucher_membershipId_status_idx` TO `MemberReward_membershipId_status_idx`;
ALTER TABLE `MemberReward` RENAME INDEX `MemberVoucher_definitionId_idx` TO `MemberReward_rewardId_idx`;
ALTER TABLE `MemberReward` RENAME INDEX `MemberVoucher_rewardProductIdSnapshot_idx` TO `MemberReward_rewardProductIdSnapshot_idx`;
ALTER TABLE `MemberReward` RENAME INDEX `MemberVoucher_fulfilledById_idx` TO `MemberReward_fulfilledById_idx`;
ALTER TABLE `MemberReward` RENAME INDEX `MemberVoucher_fulfilledAtBranchId_idx` TO `MemberReward_fulfilledAtBranchId_idx`;
ALTER TABLE `MemberReward` RENAME INDEX `MemberVoucher_cancelledById_idx` TO `MemberReward_cancelledById_idx`;

DROP INDEX `Reservation_voucherId_key` ON `OrderRewardReservation`;
DROP INDEX `Reservation_orderId_key` ON `OrderRewardReservation`;
ALTER TABLE `OrderRewardReservation` CHANGE COLUMN `voucherId` `memberRewardId` INTEGER NOT NULL;
CREATE UNIQUE INDEX `OrderRewardReservation_memberRewardId_key` ON `OrderRewardReservation`(`memberRewardId`);
CREATE UNIQUE INDEX `OrderRewardReservation_orderId_key` ON `OrderRewardReservation`(`orderId`);

ALTER TABLE `RefundTransaction` RENAME INDEX `RefundOrder_orderId_key` TO `RefundTransaction_orderId_key`;
ALTER TABLE `RefundTransaction` RENAME INDEX `RefundOrder_requestedById_idx` TO `RefundTransaction_requestedById_idx`;

ALTER TABLE `EngagementActivity` RENAME INDEX `MemberActivity_eventKey_key` TO `EngagementActivity_eventKey_key`;
ALTER TABLE `EngagementActivity` RENAME INDEX `MemberActivity_membershipId_type_occurredAt_idx` TO `EngagementActivity_membershipId_type_occurredAt_idx`;
ALTER TABLE `EngagementActivity` RENAME INDEX `MemberActivity_orderId_idx` TO `EngagementActivity_orderId_idx`;

-- 6. Recreate ForeignKeys
ALTER TABLE `Order` ADD CONSTRAINT `Order_memberRewardId_fkey` FOREIGN KEY (`memberRewardId`) REFERENCES `MemberReward`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `PointTransaction` ADD CONSTRAINT `PointTransaction_memberRewardId_fkey` FOREIGN KEY (`memberRewardId`) REFERENCES `MemberReward`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `LoyaltyReward` ADD CONSTRAINT `LoyaltyReward_merchantId_fkey` FOREIGN KEY (`merchantId`) REFERENCES `Merchant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `LoyaltyReward` ADD CONSTRAINT `LoyaltyReward_rewardProductId_fkey` FOREIGN KEY (`rewardProductId`) REFERENCES `Product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `MemberReward` ADD CONSTRAINT `MemberReward_membershipId_fkey` FOREIGN KEY (`membershipId`) REFERENCES `MerchantMembership`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `MemberReward` ADD CONSTRAINT `MemberReward_rewardId_fkey` FOREIGN KEY (`rewardId`) REFERENCES `LoyaltyReward`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `MemberReward` ADD CONSTRAINT `MemberReward_fulfilledById_fkey` FOREIGN KEY (`fulfilledById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `MemberReward` ADD CONSTRAINT `MemberReward_fulfilledAtBranchId_fkey` FOREIGN KEY (`fulfilledAtBranchId`) REFERENCES `Branch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `MemberReward` ADD CONSTRAINT `MemberReward_cancelledById_fkey` FOREIGN KEY (`cancelledById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE `MemberReward` ADD CONSTRAINT `MemberReward_rewardProductIdSnapshot_fkey` FOREIGN KEY (`rewardProductIdSnapshot`) REFERENCES `Product`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `InventoryBalance` ADD CONSTRAINT `InventoryBalance_loyaltyRewardId_fkey` FOREIGN KEY (`loyaltyRewardId`) REFERENCES `LoyaltyReward`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `InventoryMovement` ADD CONSTRAINT `InventoryMovement_loyaltyRewardId_fkey` FOREIGN KEY (`loyaltyRewardId`) REFERENCES `LoyaltyReward`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `InventoryMovement` ADD CONSTRAINT `InventoryMovement_memberRewardId_fkey` FOREIGN KEY (`memberRewardId`) REFERENCES `MemberReward`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `OrderRewardReservation` ADD CONSTRAINT `OrderRewardReservation_memberRewardId_fkey` FOREIGN KEY (`memberRewardId`) REFERENCES `MemberReward`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `OrderRewardReservation` ADD CONSTRAINT `OrderRewardReservation_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `RefundTransaction` ADD CONSTRAINT `RefundTransaction_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `RefundTransaction` ADD CONSTRAINT `RefundTransaction_requestedById_fkey` FOREIGN KEY (`requestedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `EngagementActivity` ADD CONSTRAINT `EngagementActivity_membershipId_fkey` FOREIGN KEY (`membershipId`) REFERENCES `MerchantMembership`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `EngagementActivity` ADD CONSTRAINT `EngagementActivity_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `Order`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE `ChallengeProgressEntry` ADD CONSTRAINT `ChallengeProgressEntry_activityId_fkey` FOREIGN KEY (`activityId`) REFERENCES `EngagementActivity`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
