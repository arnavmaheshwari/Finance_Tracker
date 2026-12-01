import { BadRequestException, Injectable } from '@nestjs/common';
import { MyMoneyRepository } from './my-money.repository';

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

@Injectable()
export class MyMoneyService {
  constructor(private readonly repository: MyMoneyRepository) {}

  async overview(userId: string) {
    const [funds, deposits, accounts, paymentSources, transfers] =
      await Promise.all([
        this.repository.funds(userId),
        this.repository.deposits(userId),
        this.repository.accounts(userId),
        this.repository.trackedSources(userId),
        this.repository.transferHistory(userId),
      ]);
    const fundTotal = funds.reduce((sum, fund) => sum + Number(fund.amount), 0);
    const depositTotal = deposits
      .filter((deposit) => !deposit.closed)
      .reduce((sum, deposit) => sum + Number(deposit.principal), 0);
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
      fundTotal + depositTotal + savingsTotal + paymentSourceAssets;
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
        fixedDeposits: depositTotal,
        savings: savingsTotal,
        paymentSourceAssets,
        creditCardDebt,
        allAssets,
        netWorth: allAssets - creditCardDebt,
      },
      funds,
      deposits,
      accounts,
      paymentSources,
      transfers,
      lowBalanceAlerts,
    };
  }

  async createFund(userId: string, input: Record<string, unknown>) {
    return this.repository.createFund(userId, {
      name: String(input.name || '').trim(),
      folio: input.folio ? String(input.folio) : null,
      amc: input.amc ? String(input.amc) : null,
      amount: Number(input.amount),
      startedAt: new Date(String(input.startedAt)),
      sipEnabled: Boolean(input.sipEnabled),
      sipAmount: input.sipAmount ? Number(input.sipAmount) : null,
      sipDate: input.sipDate ? Number(input.sipDate) : null,
    });
  }

  async updateFund(userId: string, id: string, input: { amount: number }) {
    if (!Number.isFinite(input.amount) || input.amount < 0) {
      throw new BadRequestException('Invested amount must be zero or more');
    }
    return this.repository.updateFund(userId, id, {
      amount: input.amount,
    });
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
    return this.repository.createAccount(userId, {
      bank: String(input.bank || '').trim(),
      nickname: input.nickname ? String(input.nickname) : null,
      currentBalance: Number(input.currentBalance),
      minimumBalance: Number(input.minimumBalance),
    });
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
