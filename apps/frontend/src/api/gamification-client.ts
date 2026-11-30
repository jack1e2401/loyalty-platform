import { requestJson, translateApiError } from "./commerce/shared";
import type {
  ExchangeTurnsResponse,
  GameCampaignDto,
  GameCampaignInput,
  GameCampaignStatus,
  GamePagination,
  GamePlayLogDto,
  GamePrizeInput,
  MemberGameStateResponse,
  PlayGameResponse,
} from "./gamification-types";

export function translateGamificationError(code: string): string {
  const map: Record<string, string> = {
    GAME_CAMPAIGN_NOT_FOUND: "Không tìm thấy chiến dịch minigame.",
    GAME_CAMPAIGN_ENDED: "Chiến dịch đã kết thúc.",
    CAMPAIGN_LOCKED_FIELDS: "Không thể đổi loại game, chế độ xác suất hoặc cấu hình lượt cơ bản sau khi đã kích hoạt.",
    MIN_TWO_PRIZES_REQUIRED: "Cần ít nhất 2 ô phần thưởng trước khi kích hoạt.",
    TOTAL_WEIGHT_MUST_BE_POSITIVE: "Tổng trọng số các ô thưởng phải lớn hơn 0.",
    PITY_PRIZE_REQUIRED: "Cần ít nhất 1 ô có quà (không phải ô trượt) khi bật bảo hiểm Pity.",
    INSUFFICIENT_GAME_TURNS: "Bạn đã hết lượt chơi cho chiến dịch này.",
    INSUFFICIENT_POINTS: "Điểm tích lũy của bạn chưa đủ để đổi thêm lượt.",
    DAILY_EXCHANGE_LIMIT_EXCEEDED: "Bạn đã đạt giới hạn đổi lượt hôm nay.",
    DAILY_PLAY_LIMIT_EXCEEDED: "Bạn đã đạt giới hạn lượt chơi hôm nay.",
    BASE64_IMAGE_NOT_ALLOWED: "Vui lòng sử dụng ảnh đã tải lên thay vì dán ảnh base64.",
    INVALID_IMAGE_URL: "Đường dẫn ảnh không hợp lệ.",
    PRIZE_HAS_PLAY_LOGS: "Không thể xóa ô thưởng đã phát sinh lượt chơi.",
    PRIZE_LOCKED_BY_LOGS: "Không thể đổi loại phần thưởng của ô đã có người trúng.",
    INVALID_DATE_RANGE: "Ngày kết thúc phải sau ngày bắt đầu.",
  };
  return map[code] ?? translateApiError(code);
}

export function createGamificationClient(
  baseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000",
  fetcher: typeof fetch = fetch,
) {
  return {
    listMerchantCampaigns(
      params: { status?: string; gameType?: string; q?: string; page?: number; limit?: number },
      token: string,
    ) {
      const search = new URLSearchParams();
      if (params.status) search.set("status", params.status);
      if (params.gameType) search.set("gameType", params.gameType);
      if (params.q?.trim()) search.set("q", params.q.trim());
      if (params.page) search.set("page", String(params.page));
      if (params.limit) search.set("limit", String(params.limit));
      const qs = search.toString();
      return requestJson<{ items: GameCampaignDto[]; pagination: GamePagination }>(
        fetcher,
        baseUrl,
        `/api/merchant/gamification/campaigns${qs ? `?${qs}` : ""}`,
        { token },
      );
    },

    createMerchantCampaign(input: GameCampaignInput, token: string) {
      return requestJson<{ campaign: GameCampaignDto }>(fetcher, baseUrl, "/api/merchant/gamification/campaigns", {
        method: "POST",
        body: input,
        token,
      });
    },

    getMerchantCampaign(campaignId: number, token: string) {
      return requestJson<{ campaign: GameCampaignDto }>(
        fetcher,
        baseUrl,
        `/api/merchant/gamification/campaigns/${campaignId}`,
        { token },
      );
    },

    updateMerchantCampaign(campaignId: number, patch: Partial<GameCampaignInput>, token: string) {
      return requestJson<{ campaign: GameCampaignDto }>(
        fetcher,
        baseUrl,
        `/api/merchant/gamification/campaigns/${campaignId}`,
        { method: "PATCH", body: patch, token },
      );
    },

    replaceCampaignPrizes(campaignId: number, prizes: GamePrizeInput[], token: string) {
      return requestJson<{ campaign: GameCampaignDto }>(
        fetcher,
        baseUrl,
        `/api/merchant/gamification/campaigns/${campaignId}/prizes`,
        { method: "PUT", body: { prizes }, token },
      );
    },

    setCampaignStatus(campaignId: number, status: GameCampaignStatus, token: string) {
      return requestJson<{ campaign: GameCampaignDto }>(
        fetcher,
        baseUrl,
        `/api/merchant/gamification/campaigns/${campaignId}/status`,
        { method: "PATCH", body: { status }, token },
      );
    },

    dryRunCampaign(campaignId: number, token: string) {
      return requestJson<{ dryRun: true; campaignId: number; prizeId: number; prizeType: string; prizeLabel: string }>(
        fetcher,
        baseUrl,
        `/api/merchant/gamification/campaigns/${campaignId}/dry-run`,
        { method: "POST", body: {}, token },
      );
    },

    listCampaignLogs(campaignId: number, page = 1, limit = 20, token: string) {
      return requestJson<{ items: GamePlayLogDto[]; pagination: GamePagination }>(
        fetcher,
        baseUrl,
        `/api/merchant/gamification/campaigns/${campaignId}/logs?page=${page}&limit=${limit}`,
        { token },
      );
    },

    listPublicGames(slug: string) {
      return requestJson<{ merchant: { id: number; name: string; slug: string }; campaigns: GameCampaignDto[] }>(
        fetcher,
        baseUrl,
        `/api/public/stores/${encodeURIComponent(slug)}/gamification`,
      );
    },

    getMemberGameState(slug: string, campaignId: number, token: string) {
      return requestJson<MemberGameStateResponse>(
        fetcher,
        baseUrl,
        `/api/member/stores/${encodeURIComponent(slug)}/gamification/${campaignId}/state`,
        { token },
      );
    },

    exchangeTurns(slug: string, campaignId: number, turnsCount: number, idempotencyKey: string, token: string) {
      return requestJson<ExchangeTurnsResponse>(
        fetcher,
        baseUrl,
        `/api/member/stores/${encodeURIComponent(slug)}/gamification/${campaignId}/exchange-turns`,
        {
          method: "POST",
          body: { turnsCount, idempotencyKey },
          token,
        },
      );
    },

    playGame(slug: string, campaignId: number, idempotencyKey: string, token: string) {
      return requestJson<PlayGameResponse>(
        fetcher,
        baseUrl,
        `/api/member/stores/${encodeURIComponent(slug)}/gamification/${campaignId}/play`,
        {
          method: "POST",
          body: { idempotencyKey },
          token,
        },
      );
    },

    listMemberHistory(slug: string, campaignId: number, page = 1, limit = 20, token: string) {
      return requestJson<{ items: GamePlayLogDto[]; pagination: GamePagination }>(
        fetcher,
        baseUrl,
        `/api/member/stores/${encodeURIComponent(slug)}/gamification/${campaignId}/history?page=${page}&limit=${limit}`,
        { token },
      );
    },
  };
}
