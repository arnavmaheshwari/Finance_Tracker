import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { MyMoneyRepository } from './my-money.repository';

const MFAPI_BASE_URL = 'https://api.mfapi.in/mf';
const NAV_HISTORY_CACHE_MS = 6 * 60 * 60 * 1000;

type MfapiScheme = { schemeCode: number; schemeName: string };
type MfapiNav = { date: string; nav: string };
type MfapiResponse = {
  status?: string;
  meta?: { scheme_code?: number; scheme_name?: string };
  data?: MfapiNav[];
};

const isMfapiScheme = (
  value: unknown,
): value is { schemeCode: unknown; schemeName: string } => {
  if (typeof value !== 'object' || value === null) return false;
  const scheme = value as { schemeCode?: unknown; schemeName?: unknown };
  return (
    Number.isSafeInteger(Number(scheme.schemeCode)) &&
    Number(scheme.schemeCode) > 0 &&
    typeof scheme.schemeName === 'string'
  );
};

const parseMfapiSchemeCode = (value: string | null) => {
  if (!value || !/^\d+$/.test(value)) return null;
  const schemeCode = Number(value);
  return Number.isSafeInteger(schemeCode) && schemeCode > 0 ? schemeCode : null;
};

const hasAtMostFourDecimalPlaces = (value: number) =>
  Number(value.toFixed(4)) === value;

const mfapiDate = (value: string): Date | null => {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!match) return null;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCDate() === day &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCFullYear() === year
    ? date
    : null;
};

const isoDate = (value: Date) => value.toISOString().slice(0, 10);

const istDateKey = (date: Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const part = (type: string) =>
    parts.find((value) => value.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

const validNavEntries = (data: MfapiNav[] = []) => {
  const byDate = new Map<string, { nav: number; navDate: Date }>();
  for (const entry of data) {
    const nav = Number(entry.nav);
    const navDate = mfapiDate(entry.date);
    if (Number.isFinite(nav) && nav > 0 && navDate) {
      byDate.set(isoDate(navDate), { nav, navDate });
    }
  }
  return [...byDate.values()].sort(
    (left, right) => left.navDate.getTime() - right.navDate.getTime(),
  );
};

export interface FixedDepositUpdateInput {
  bank?: string;
  principal?: number;
  interestRate?: number;
  startDate?: string;
  maturityDate?: string;
  maturityAmount?: number;
}

export interface AccountTransferUpdateInput {
  fromAccountId: string;
  toAccountId: string;
  amount: number;
  description: string;
}

export interface MutualFundUpdateInput {
  amount: number;
  units?: number | null;
  schemeCode?: number | null;
  schemeName?: string | null;
  name?: string;
  folio?: string | null;
  amc?: string | null;
  startedAt?: string;
}

export const OTHER_ASSET_TYPES = ['EPF', 'PPF', 'VPF', 'CUSTOM'] as const;
export type OtherAssetType = (typeof OTHER_ASSET_TYPES)[number];

export const MY_MONEY_PANEL_ORDER = [
  'savings',
  'cash',
  'pluxee',
  'credit-cards',
  'other-balances',
  'fixed-deposits',
  'closed-fixed-deposits',
  'other-assets',
  'insurance',
  'mutual-funds',
  'transfer-history',
] as const;

export interface OtherAssetInput {
  type: OtherAssetType;
  name: string;
  provider?: string | null;
  accountReference?: string | null;
  investedAmount?: number | null;
  currentValue: number;
  valueAsOf: string;
  notes?: string | null;
}

export interface InsurancePolicyInput {
  name: string;
  institution: string;
  startDate: string;
  maturityDate: string;
  sumInsured: number;
}

@Injectable()
export class MyMoneyService {
  private readonly logger = new Logger(MyMoneyService.name);

  constructor(private readonly repository: MyMoneyRepository) {}

  async getMyMoneyLayout(userId: string) {
    const saved = await this.repository.myMoneyLayout(userId);
    if (!saved) return { panelOrder: [...MY_MONEY_PANEL_ORDER] };
    return {
      panelOrder: this.normalizePanelOrder(JSON.parse(saved.panelOrder)),
    };
  }

  async saveMyMoneyLayout(userId: string, panelOrder: unknown) {
    const normalized = this.normalizePanelOrder(panelOrder);
    await this.repository.saveMyMoneyLayout(userId, normalized);
    return { panelOrder: normalized };
  }

  private normalizePanelOrder(value: unknown) {
    if (!Array.isArray(value) || value.length > MY_MONEY_PANEL_ORDER.length) {
      throw new BadRequestException('Invalid My Money panel order');
    }
    const allowed = new Set<string>(MY_MONEY_PANEL_ORDER);
    const order: string[] = [];
    for (const panel of value) {
      if (
        typeof panel !== 'string' ||
        !allowed.has(panel) ||
        order.includes(panel)
      ) {
        throw new BadRequestException('Invalid My Money panel order');
      }
      order.push(panel);
    }
    for (const panel of MY_MONEY_PANEL_ORDER) {
      if (!order.includes(panel)) order.push(panel);
    }
    return order;
  }

  async overview(userId: string) {
    const [
      funds,
      deposits,
      otherAssets,
      insurancePolicies,
      accounts,
      paymentSources,
      transfers,
    ] = await Promise.all([
      this.repository.funds(userId),
      this.repository.deposits(userId),
      this.repository.otherAssets(userId),
      this.repository.insurancePolicies(userId),
      this.repository.accounts(userId),
      this.repository.trackedSources(userId),
      this.repository.transferHistory(userId),
    ]);
    const investedFundTotal = funds.reduce(
      (sum, fund) => sum + Number(fund.amount),
      0,
    );
    const fundsUsingInvestedFallback = funds.filter(
      (fund) => fund.units == null || fund.lastNav == null,
    ).length;
    const fundTotal = funds.reduce(
      (sum, fund) =>
        sum +
        (fund.units == null || fund.lastNav == null
          ? Number(fund.amount)
          : Number(fund.units) * Number(fund.lastNav)),
      0,
    );
    const depositTotal = deposits
      .filter((deposit) => !deposit.closed)
      .reduce((sum, deposit) => sum + Number(deposit.principal), 0);
    const otherAssetTotal = otherAssets.reduce(
      (sum, asset) => sum + Number(asset.currentValue),
      0,
    );
    const savingsTotal = accounts.reduce(
      (sum, account) => sum + Number(account.currentBalance),
      0,
    );
    const paymentSourceAssets = paymentSources.reduce(
      (sum, source) =>
        sum +
        (source.type === 'CREDIT_CARD'
          ? Math.max(0, -Number(source.currentBalance || 0))
          : Number(source.currentBalance || 0)),
      0,
    );
    const creditCardDebt = paymentSources
      .filter((source) => source.type === 'CREDIT_CARD')
      .reduce(
        (sum, source) => sum + Math.max(0, Number(source.currentBalance || 0)),
        0,
      );
    const allAssets =
      fundTotal +
      depositTotal +
      otherAssetTotal +
      savingsTotal +
      paymentSourceAssets;
    const lowBalanceAlerts = accounts
      .filter(
        (account) =>
          Number(account.currentBalance) < Number(account.minimumBalance),
      )
      .map((account) => ({
        accountId: account.id,
        bank: account.bank,
        nickname: account.nickname,
        balance: Number(account.currentBalance),
        minimumBalance: Number(account.minimumBalance),
      }));

    return {
      totals: {
        mutualFunds: fundTotal,
        mutualFundsInvested: investedFundTotal,
        mutualFundsUsingInvestedFallback: fundsUsingInvestedFallback,
        fixedDeposits: depositTotal,
        otherAssets: otherAssetTotal,
        savings: savingsTotal,
        paymentSourceAssets,
        creditCardDebt,
        allAssets,
        netWorth: allAssets - creditCardDebt,
      },
      funds: funds.map((fund) => ({
        ...fund,
        currentNav: fund.lastNav,
        navDate: fund.lastNavDate,
        lastNavSyncedAt: fund.navSyncedAt,
      })),
      deposits,
      otherAssets,
      insurancePolicies,
      accounts,
      paymentSources,
      transfers,
      lowBalanceAlerts,
    };
  }

  async createFund(userId: string, input: Record<string, unknown>) {
    const amount = Number(input.amount);
    const units =
      input.units === undefined || input.units === null || input.units === ''
        ? null
        : Number(input.units);
    const schemeCode =
      input.schemeCode === undefined ||
      input.schemeCode === null ||
      input.schemeCode === ''
        ? null
        : Number(input.schemeCode);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new BadRequestException('Invested amount must be zero or more');
    }
    if (
      units !== null &&
      (!Number.isFinite(units) ||
        units < 0 ||
        !hasAtMostFourDecimalPlaces(units))
    ) {
      throw new BadRequestException(
        'Units must be zero or more with up to 4 decimal places',
      );
    }
    if (
      schemeCode !== null &&
      (!Number.isSafeInteger(schemeCode) || schemeCode <= 0)
    ) {
      throw new BadRequestException('Choose a valid MFapi scheme');
    }
    if (schemeCode !== null && !String(input.schemeName || '').trim()) {
      throw new BadRequestException(
        'Choose a scheme from MFapi search results',
      );
    }
    return this.repository.createFund(userId, {
      name: String(input.name || '').trim(),
      folio: input.folio ? String(input.folio) : null,
      amc: input.amc ? String(input.amc) : null,
      amount,
      units,
      schemeCode: schemeCode === null ? null : String(schemeCode),
      schemeName: schemeCode
        ? String(input.schemeName || '').trim() || null
        : null,
      startedAt: new Date(String(input.startedAt)),
      sipEnabled: Boolean(input.sipEnabled),
      sipAmount: input.sipAmount ? Number(input.sipAmount) : null,
      sipDate: input.sipDate ? Number(input.sipDate) : null,
    });
  }

  async updateFund(userId: string, id: string, input: MutualFundUpdateInput) {
    if (!Number.isFinite(input.amount) || input.amount < 0) {
      throw new BadRequestException('Invested amount must be zero or more');
    }
    if (input.name !== undefined) {
      const name = input.name.trim();
      if (!name || name.length > 100) {
        throw new BadRequestException(
          'Fund name must contain 1 to 100 characters',
        );
      }
    }
    for (const [label, value] of [
      ['Folio number', input.folio],
      ['AMC', input.amc],
    ] as const) {
      if (value !== undefined && value !== null && value.length > 100) {
        throw new BadRequestException(
          `${label} must be 100 characters or fewer`,
        );
      }
    }
    let startedAt: Date | undefined;
    if (input.startedAt !== undefined) {
      const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.startedAt);
      startedAt = dateMatch
        ? new Date(
            Date.UTC(
              Number(dateMatch[1]),
              Number(dateMatch[2]) - 1,
              Number(dateMatch[3]),
            ),
          )
        : new Date(Number.NaN);
      if (
        !dateMatch ||
        Number.isNaN(startedAt.getTime()) ||
        startedAt.getUTCFullYear() !== Number(dateMatch[1]) ||
        startedAt.getUTCMonth() !== Number(dateMatch[2]) - 1 ||
        startedAt.getUTCDate() !== Number(dateMatch[3])
      ) {
        throw new BadRequestException('Enter a valid start date');
      }
    }
    if (
      input.units !== undefined &&
      input.units !== null &&
      (!Number.isFinite(input.units) ||
        input.units < 0 ||
        !hasAtMostFourDecimalPlaces(input.units))
    ) {
      throw new BadRequestException(
        'Units must be zero or more with up to 4 decimal places',
      );
    }
    if (
      input.schemeCode !== undefined &&
      input.schemeCode !== null &&
      (!Number.isSafeInteger(input.schemeCode) || input.schemeCode <= 0)
    ) {
      throw new BadRequestException('Choose a valid MFapi scheme');
    }
    if (
      input.schemeCode !== undefined &&
      input.schemeCode !== null &&
      !input.schemeName?.trim()
    ) {
      throw new BadRequestException(
        'Choose a scheme from MFapi search results',
      );
    }
    return this.repository.updateFund(userId, id, {
      amount: input.amount,
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.folio !== undefined
        ? { folio: input.folio?.trim() || null }
        : {}),
      ...(input.amc !== undefined ? { amc: input.amc?.trim() || null } : {}),
      ...(startedAt !== undefined ? { startedAt } : {}),
      ...(input.units !== undefined ? { units: input.units } : {}),
      ...(input.schemeCode !== undefined
        ? {
            schemeCode:
              input.schemeCode === null ? null : String(input.schemeCode),
            schemeName:
              input.schemeCode === null ? null : input.schemeName?.trim(),
          }
        : {}),
    });
  }

  deleteFund(userId: string, id: string) {
    return this.repository.deleteFund(userId, id);
  }

  async searchFundSchemes(query: string): Promise<MfapiScheme[]> {
    const normalized = query.trim();
    if (normalized.length < 2 || normalized.length > 100) {
      throw new BadRequestException(
        'Enter between 2 and 100 characters to search fund schemes',
      );
    }

    try {
      const response = await this.requestMfapi<unknown>(
        `/search?q=${encodeURIComponent(normalized)}`,
      );
      if (!Array.isArray(response)) {
        throw new Error('MFapi returned an invalid scheme list');
      }
      return response
        .filter(isMfapiScheme)
        .slice(0, 30)
        .map((scheme) => ({
          schemeCode: Number(scheme.schemeCode),
          schemeName: scheme.schemeName,
        }));
    } catch (error) {
      this.logger.warn(
        `MFapi scheme search failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      throw new BadGatewayException('MFapi scheme search is unavailable');
    }
  }

  async syncFundNav(userId: string) {
    const funds = await this.repository.funds(userId);
    const results: Array<{
      fundId: string;
      status: 'synced' | 'unlinked' | 'failed';
      navDate?: string;
    }> = [];

    for (let index = 0; index < funds.length; index += 4) {
      const batch = await Promise.all(
        funds.slice(index, index + 4).map(async (fund) => {
          const schemeCode = parseMfapiSchemeCode(fund.schemeCode);
          if (!schemeCode || !fund.schemeCode) {
            return { fundId: fund.id, status: 'unlinked' as const };
          }

          let latest: { nav: number; navDate: Date };
          try {
            const response = await this.requestMfapi<MfapiResponse>(
              `/${schemeCode}/latest`,
            );
            const latestEntries = validNavEntries(response.data || []);
            const latestEntry = latestEntries[latestEntries.length - 1];
            if (response.status !== 'SUCCESS' || !latestEntry) {
              throw new Error('MFapi returned no valid NAV');
            }
            latest = latestEntry;
          } catch (error) {
            this.logger.warn(
              `MFapi NAV sync failed for fund ${fund.id}: ${error instanceof Error ? error.message : 'unknown error'}`,
            );
            return { fundId: fund.id, status: 'failed' as const };
          }

          const syncedAt = new Date();
          await this.repository.saveFundNav(userId, fund.id, {
            schemeCode: fund.schemeCode,
            nav: latest.nav,
            navDate: latest.navDate,
            syncedAt,
          });
          return {
            fundId: fund.id,
            status: 'synced' as const,
            navDate: isoDate(latest.navDate),
          };
        }),
      );
      results.push(...batch);
    }

    return {
      results,
      syncedAt: new Date().toISOString(),
    };
  }

  async fundNavHistory(userId: string, id: string, forceRefresh = false) {
    const fund = await this.repository.findFund(userId, id);
    if (!fund) throw new BadRequestException('Mutual fund not found');
    const schemeCode = parseMfapiSchemeCode(fund.schemeCode);
    const cached = await this.repository.fundNavHistory(userId, id);
    const cacheIsFresh =
      fund.historySyncedAt &&
      Date.now() - fund.historySyncedAt.getTime() < NAV_HISTORY_CACHE_MS;
    if (!forceRefresh && cached.length > 0 && (cacheIsFresh || !schemeCode)) {
      return { history: cached, source: 'cache', unavailable: false };
    }
    if (!schemeCode || !fund.schemeCode) {
      return { history: cached, source: 'cache', unavailable: true };
    }

    let history: Array<{ nav: number; navDate: Date }>;
    try {
      const startDate = isoDate(fund.startedAt);
      const endDate = istDateKey(new Date());
      const response = await this.requestMfapi<MfapiResponse>(
        `/${schemeCode}?startDate=${startDate}&endDate=${endDate}`,
      );
      history = validNavEntries(response.data || []);
      if (response.status !== 'SUCCESS' || history.length === 0) {
        throw new Error('MFapi returned no NAV history');
      }
    } catch (error) {
      this.logger.warn(
        `MFapi NAV history failed for fund ${fund.id}: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
      return { history: cached, source: 'cache', unavailable: true };
    }

    await this.repository.replaceFundNavHistory(
      userId,
      id,
      fund.schemeCode,
      history,
      new Date(),
    );
    return {
      history,
      source: 'mfapi',
      unavailable: false,
    };
  }

  private async requestMfapi<T>(path: string): Promise<T> {
    const response = await fetch(`${MFAPI_BASE_URL}${path}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      throw new Error(`MFapi returned HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  }

  async createDeposit(userId: string, input: Record<string, unknown>) {
    return this.repository.createDeposit(userId, {
      bank: String(input.bank || '').trim(),
      principal: Number(input.principal),
      interestRate: Number(input.interestRate),
      startDate: new Date(String(input.startDate)),
      maturityDate: new Date(String(input.maturityDate)),
      maturityAmount: Number(input.maturityAmount),
    });
  }

  async createOtherAsset(userId: string, input: OtherAssetInput) {
    const asset = this.normalizeOtherAsset(input);
    return this.repository.createOtherAsset(userId, asset);
  }

  async updateOtherAsset(userId: string, id: string, input: OtherAssetInput) {
    const asset = this.normalizeOtherAsset(input);
    return this.repository.updateOtherAsset(userId, id, asset);
  }

  deleteOtherAsset(userId: string, id: string) {
    return this.repository.deleteOtherAsset(userId, id);
  }

  async createInsurancePolicy(userId: string, input: InsurancePolicyInput) {
    return this.repository.createInsurancePolicy(
      userId,
      this.normalizeInsurancePolicy(input),
    );
  }

  async updateInsurancePolicy(
    userId: string,
    id: string,
    input: InsurancePolicyInput,
  ) {
    return this.repository.updateInsurancePolicy(
      userId,
      id,
      this.normalizeInsurancePolicy(input),
    );
  }

  deleteInsurancePolicy(userId: string, id: string) {
    return this.repository.deleteInsurancePolicy(userId, id);
  }

  private normalizeInsurancePolicy(input: InsurancePolicyInput) {
    if (!input || typeof input !== 'object') {
      throw new BadRequestException('Enter insurance policy details');
    }
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    const institution =
      typeof input.institution === 'string' ? input.institution.trim() : '';
    if (!name || name.length > 100) {
      throw new BadRequestException(
        'Policy name must contain 1 to 100 characters',
      );
    }
    if (!institution || institution.length > 100) {
      throw new BadRequestException(
        'Institution must contain 1 to 100 characters',
      );
    }
    if (!Number.isFinite(input.sumInsured) || input.sumInsured <= 0) {
      throw new BadRequestException('Sum insured must be greater than zero');
    }
    const parseDate = (value: string) => {
      const match =
        typeof value === 'string'
          ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
          : null;
      if (!match) return null;
      const [, yearText, monthText, dayText] = match;
      const year = Number(yearText);
      const month = Number(monthText);
      const day = Number(dayText);
      const date = new Date(Date.UTC(year, month - 1, day));
      return date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
        ? date
        : null;
    };
    const startDate = parseDate(input.startDate);
    const maturityDate = parseDate(input.maturityDate);
    if (!startDate || !maturityDate || maturityDate <= startDate) {
      throw new BadRequestException(
        'Enter valid dates with maturity after the start date',
      );
    }
    return {
      name,
      institution,
      startDate,
      maturityDate,
      sumInsured: input.sumInsured,
    };
  }

  private normalizeOtherAsset(input: OtherAssetInput) {
    if (
      !input ||
      typeof input.type !== 'string' ||
      !OTHER_ASSET_TYPES.includes(input.type as OtherAssetType)
    ) {
      throw new BadRequestException('Choose a valid asset type');
    }
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name || name.length > 100) {
      throw new BadRequestException(
        'Asset name must contain 1 to 100 characters',
      );
    }
    const provider =
      typeof input.provider === 'string' ? input.provider.trim() || null : null;
    const accountReference =
      typeof input.accountReference === 'string'
        ? input.accountReference.trim() || null
        : null;
    const notes =
      typeof input.notes === 'string' ? input.notes.trim() || null : null;
    if (provider && provider.length > 100) {
      throw new BadRequestException('Provider must be 100 characters or fewer');
    }
    if (accountReference && accountReference.length > 100) {
      throw new BadRequestException(
        'Account reference must be 100 characters or fewer',
      );
    }
    if (notes && notes.length > 1000) {
      throw new BadRequestException('Notes must be 1000 characters or fewer');
    }
    if (
      input.investedAmount != null &&
      (!Number.isFinite(input.investedAmount) || input.investedAmount < 0)
    ) {
      throw new BadRequestException(
        'Contributions/invested amount must be zero or more',
      );
    }
    if (!Number.isFinite(input.currentValue) || input.currentValue < 0) {
      throw new BadRequestException('Current value must be zero or more');
    }
    const dateMatch =
      typeof input.valueAsOf === 'string'
        ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(input.valueAsOf)
        : null;
    const year = dateMatch ? Number(dateMatch[1]) : 0;
    const month = dateMatch ? Number(dateMatch[2]) : 0;
    const day = dateMatch ? Number(dateMatch[3]) : 0;
    const valueAsOf = dateMatch
      ? new Date(Date.UTC(year, month - 1, day))
      : new Date(Number.NaN);
    if (
      !dateMatch ||
      valueAsOf.getUTCFullYear() !== year ||
      valueAsOf.getUTCMonth() !== month - 1 ||
      valueAsOf.getUTCDate() !== day
    ) {
      throw new BadRequestException('Enter a valid value date');
    }
    return {
      type: input.type as OtherAssetType,
      name,
      provider,
      accountReference,
      investedAmount: input.investedAmount ?? null,
      currentValue: input.currentValue,
      valueAsOf,
      notes,
    };
  }

  async updateDeposit(
    userId: string,
    id: string,
    input: FixedDepositUpdateInput,
  ) {
    const existing = await this.repository.findDeposit(userId, id);
    if (!existing) throw new BadRequestException('Fixed deposit not found');
    if (existing.closed)
      throw new BadRequestException('Fixed deposit is already closed');
    const data: Record<string, unknown> = {};

    if (input.bank !== undefined) {
      const bank = input.bank.trim();
      if (!bank) throw new BadRequestException('Bank is required');
      data.bank = bank;
    }

    for (const [label, amount] of [
      ['Principal', input.principal],
      ['Interest rate', input.interestRate],
      ['Maturity amount', input.maturityAmount],
    ] as const) {
      if (amount !== undefined && (!Number.isFinite(amount) || amount < 0)) {
        throw new BadRequestException(`${label} must be zero or more`);
      }
    }

    const startDate =
      input.startDate === undefined
        ? existing.startDate
        : new Date(input.startDate);
    const maturityDate =
      input.maturityDate === undefined
        ? existing.maturityDate
        : new Date(input.maturityDate);
    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(maturityDate.getTime()) ||
      maturityDate <= startDate
    ) {
      throw new BadRequestException(
        'Maturity date must be after the start date',
      );
    }

    if (input.principal !== undefined) data.principal = input.principal;
    if (input.interestRate !== undefined)
      data.interestRate = input.interestRate;
    if (input.startDate !== undefined) data.startDate = startDate;
    if (input.maturityDate !== undefined) data.maturityDate = maturityDate;
    if (input.maturityAmount !== undefined)
      data.maturityAmount = input.maturityAmount;

    return this.repository.updateDeposit(userId, id, data);
  }

  async closeDeposit(
    userId: string,
    id: string,
    input: { accountId: string; payoutAmount: number },
  ) {
    if (!input.accountId?.trim()) {
      throw new BadRequestException('Receiving account is required');
    }
    if (!Number.isFinite(input.payoutAmount) || input.payoutAmount <= 0) {
      throw new BadRequestException('Payout amount must be greater than zero');
    }
    return this.repository.closeDeposit(userId, id, input);
  }

  async createAccount(userId: string, input: Record<string, unknown>) {
    return this.repository.createAccount(
      userId,
      this.normalizeAccountInput(input),
    );
  }

  async updateAccount(
    userId: string,
    id: string,
    input: Record<string, unknown>,
  ) {
    return this.repository.updateAccount(
      userId,
      id,
      this.normalizeAccountInput(input),
    );
  }

  async deleteAccount(userId: string, id: string) {
    return this.repository.deleteAccount(userId, id);
  }

  private normalizeAccountInput(input: Record<string, unknown>) {
    const bank = typeof input.bank === 'string' ? input.bank.trim() : '';
    const currentBalance =
      typeof input.currentBalance === 'number' ||
      typeof input.currentBalance === 'string'
        ? Number(input.currentBalance)
        : Number.NaN;
    const minimumBalance =
      typeof input.minimumBalance === 'number' ||
      typeof input.minimumBalance === 'string'
        ? Number(input.minimumBalance)
        : Number.NaN;

    if (!bank) throw new BadRequestException('Bank name is required');
    if (!Number.isFinite(currentBalance) || currentBalance < 0) {
      throw new BadRequestException(
        'Current balance must be a non-negative amount',
      );
    }
    if (!Number.isFinite(minimumBalance) || minimumBalance < 0) {
      throw new BadRequestException(
        'Minimum balance must be a non-negative amount',
      );
    }
    if (
      input.nickname !== undefined &&
      input.nickname !== null &&
      typeof input.nickname !== 'string'
    ) {
      throw new BadRequestException('Nickname must be text');
    }

    return {
      bank,
      nickname:
        typeof input.nickname === 'string'
          ? input.nickname.trim() || null
          : null,
      currentBalance,
      minimumBalance,
    };
  }

  async transfer(
    userId: string,
    input: {
      fromAccountId: string;
      toAccountId?: string;
      toPaymentSourceId?: string;
      amount: number;
      description: string;
    },
  ) {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new BadRequestException(
        'Transfer amount must be greater than zero',
      );
    }
    if (Boolean(input.toAccountId) === Boolean(input.toPaymentSourceId)) {
      throw new BadRequestException('Choose exactly one transfer destination');
    }
    if (!input.description?.trim()) {
      throw new BadRequestException('Transfer description is required');
    }
    return this.repository.transfer(userId, input);
  }

  async updateTransfer(
    userId: string,
    id: string,
    input: AccountTransferUpdateInput,
  ) {
    if (!input.fromAccountId?.trim() || !input.toAccountId?.trim()) {
      throw new BadRequestException('Source and destination are required');
    }
    if (input.fromAccountId === input.toAccountId) {
      throw new BadRequestException(
        'Source and destination must be different accounts',
      );
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new BadRequestException(
        'Transfer amount must be greater than zero',
      );
    }
    if (!input.description?.trim()) {
      throw new BadRequestException('Transfer description is required');
    }
    return this.repository.updateTransfer(userId, id, input);
  }

  cancelTransfer(userId: string, id: string) {
    return this.repository.cancelTransfer(userId, id);
  }
}
