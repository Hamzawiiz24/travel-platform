import { HttpService } from '@nestjs/axios';
import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { firstValueFrom } from 'rxjs';
import { ReferenceDataService } from '../reference-data/reference-data.service';
import { ExchangeRate, ExchangeRateDocument } from './schemas/exchange-rate.schema';

// Rates are always fetched with USD as the base. Any two currencies are converted
// through it: amount / rate[from] * rate[to]. (Changing the base is a paid feature.)
const BASE = 'USD';
const API_URL = 'https://api.fxratesapi.com/latest';
const TIMEOUT_MS = 5000;

interface FxApiResponse {
  success?: boolean;
  date?: string;
  timestamp?: number;
  rates?: Record<string, number>;
}

export interface RatesSnapshot {
  base: string;
  rates: Record<string, number>;
  rateDate: Date; // ITN-18: shown to the user
  fetchedAt: Date;
  stale: boolean; // true = the API was unavailable, these are the last cached rates
}

/** Round to 2 decimals */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

@Injectable()
export class FxService {
  private readonly logger = new Logger(FxService.name);

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
    private readonly referenceData: ReferenceDataService,
    @InjectModel(ExchangeRate.name) private readonly rateModel: Model<ExchangeRateDocument>,
  ) {}

  /** The code must be a supported currency (Countries.csv), otherwise 400. Returns it in uppercase. */
  async assertSupportedCurrency(code: string | null | undefined): Promise<string> {
    const upper = String(code ?? '').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(upper) || !(await this.referenceData.isSupportedCurrency(upper))) {
      throw new BadRequestException(`Unsupported currency code: ${code}`);
    }
    return upper;
  }

  /**
   * ITN-18: rates are fetched at most once per day and cached in the database.
   * If the API fails, the last cached rates are used. Only if nothing was ever cached -> 503.
   */
  async getRates(): Promise<RatesSnapshot> {
    const cached = await this.rateModel.findOne({ base: BASE });
    // FX_SIMULATE_FAILURE=true (backend/.env) forces a call to the API that fails, to demo the error handling
    if (cached && !this.simulateFailure() && this.sameUtcDay(cached.fetchedAt, new Date())) {
      return this.toSnapshot(cached, false);
    }

    try {
      const fresh = await this.fetchFromApi();
      const saved = await this.rateModel.findOneAndUpdate(
        { base: BASE },
        { base: BASE, rates: fresh.rates, rateDate: fresh.rateDate, fetchedAt: new Date() },
        { upsert: true, new: true },
      );
      return this.toSnapshot(saved!, false);
    } catch (error) {
      // Never log or return the API key - only the error message
      this.logger.warn(`FXRatesAPI request failed: ${(error as Error).message}`);
      if (cached) return this.toSnapshot(cached, true);
      throw new ServiceUnavailableException('Exchange rates unavailable');
    }
  }

  /** Convert with rates already loaded (load once per request, convert many amounts) */
  convertWith(snapshot: RatesSnapshot, amount: number, from: string, to: string): number {
    if (from === to) return amount;
    const fromRate = snapshot.rates[from];
    const toRate = snapshot.rates[to];
    if (!fromRate || !toRate) {
      throw new ServiceUnavailableException(`Exchange rate unavailable for ${!fromRate ? from : to}`);
    }
    return (amount / fromRate) * toRate;
  }

  /** Convert one amount (used by GET /api/fx/convert) */
  async convert(amount: number, from: string, to: string) {
    const fromCode = await this.assertSupportedCurrency(from);
    const toCode = await this.assertSupportedCurrency(to);
    if (fromCode === toCode) {
      return { amount, from: fromCode, to: toCode, result: round2(amount), rateDate: null, stale: false };
    }
    const snapshot = await this.getRates();
    return {
      amount,
      from: fromCode,
      to: toCode,
      result: round2(this.convertWith(snapshot, amount, fromCode, toCode)),
      rateDate: snapshot.rateDate,
      stale: snapshot.stale,
    };
  }

  private simulateFailure(): boolean {
    return this.config.get<string>('FX_SIMULATE_FAILURE') === 'true';
  }

  private async fetchFromApi(): Promise<{ rates: Record<string, number>; rateDate: Date }> {
    if (this.simulateFailure()) throw new Error('Simulated FXRatesAPI failure (FX_SIMULATE_FAILURE=true)');
    const apiKey = this.config.get<string>('FXRATES_API_KEY');
    const response = await firstValueFrom(
      this.http.get<FxApiResponse>(API_URL, {
        params: { base: BASE },
        // The key goes in a header (not the URL), so it never shows up in logs or responses
        headers: apiKey ? { Authorization: `Bearer ${apiKey}` } : {},
        timeout: TIMEOUT_MS,
      }),
    );
    const data = response.data;
    if (!data || data.success === false || !data.rates || typeof data.rates !== 'object') {
      throw new Error('Unexpected response from FXRatesAPI');
    }
    let rateDate = data.date ? new Date(data.date) : new Date((data.timestamp ?? Date.now() / 1000) * 1000);
    if (Number.isNaN(rateDate.getTime())) rateDate = new Date();
    return { rates: { ...data.rates, [BASE]: 1 }, rateDate };
  }

  private sameUtcDay(a: Date, b: Date): boolean {
    return a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
  }

  private toSnapshot(doc: ExchangeRateDocument, stale: boolean): RatesSnapshot {
    return { base: doc.base, rates: doc.rates, rateDate: doc.rateDate, fetchedAt: doc.fetchedAt, stale };
  }
}
