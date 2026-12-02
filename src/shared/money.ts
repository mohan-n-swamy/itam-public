export type CurrencyCode = 'INR' | string;

export type Money = Readonly<{
  amount_paise: bigint;
  currency: CurrencyCode;
}>;

export type FxConversionInput = Readonly<{
  source_amount_minor: bigint;
  source_minor_units: number;
  source_currency: CurrencyCode;
  target_currency?: CurrencyCode;
  fx_rate: string;
  fx_date: string;
}>;

const DECIMAL_RE = /^-?\d+(\.\d+)?$/;

export function paise(amount_paise: bigint | number, currency: CurrencyCode = 'INR'): Money {
  if (typeof amount_paise === 'number') {
    if (!Number.isInteger(amount_paise)) {
      throw new Error('E3 money refusal: money input must be integer paise');
    }
    if (!Number.isSafeInteger(amount_paise)) {
      throw new Error('E3 money refusal: number paise input must be safe integer; pass bigint');
    }
    return { amount_paise: BigInt(amount_paise), currency };
  }
  return { amount_paise, currency };
}

export function addMoney(values: readonly Money[]): Money {
  if (values.length === 0) {
    return paise(0n);
  }
  const currency = values[0].currency;
  let total = 0n;
  for (const value of values) {
    if (value.currency !== currency) {
      throw new Error('E3 money refusal: mixed currency requires explicit stored FX conversion');
    }
    total += value.amount_paise;
  }
  return { amount_paise: total, currency };
}

export function assertPaiseColumn(columnName: string, sqlType: string): void {
  if (!/_paise$/.test(columnName)) {
    throw new Error('E3 money refusal: money column must end with _paise');
  }
  if (!/^(integer|bigint)$/i.test(sqlType.trim())) {
    throw new Error('E3 money refusal: money column type must be INTEGER or BIGINT');
  }
}

export function formatMoney(value: Money): string {
  const sign = value.amount_paise < 0n ? '-' : '';
  const abs = value.amount_paise < 0n ? -value.amount_paise : value.amount_paise;
  const rupees = abs / 100n;
  const cents = abs % 100n;
  return `${sign}${value.currency} ${rupees}.${cents.toString().padStart(2, '0')}`;
}

export function convertMinorToPaise(input: FxConversionInput): Money {
  if (!DECIMAL_RE.test(input.fx_rate)) {
    throw new Error('E3 money refusal: fx_rate must be stored decimal data');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fx_date)) {
    throw new Error('E4 time refusal: fx_date must be a calendar date');
  }
  if (!Number.isInteger(input.source_minor_units) || input.source_minor_units < 0) {
    throw new Error('E3 money refusal: source_minor_units must be a non-negative integer');
  }

  const [wholePart, fractionPart = ''] = input.fx_rate.split('.');
  const scale = 10n ** BigInt(fractionPart.length);
  const rateNumerator = BigInt(wholePart + fractionPart);
  const sourceScale = 10n ** BigInt(input.source_minor_units);
  const numerator = input.source_amount_minor * rateNumerator * 100n;
  const denominator = sourceScale * scale;

  return {
    amount_paise: divideHalfUp(numerator, denominator),
    currency: input.target_currency ?? 'INR',
  };
}

export function divideHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (denominator <= 0n) {
    throw new Error('E3 money refusal: denominator must be positive');
  }
  const sign = numerator < 0n ? -1n : 1n;
  const absNumerator = numerator < 0n ? -numerator : numerator;
  const quotient = absNumerator / denominator;
  const remainder = absNumerator % denominator;
  const rounded = remainder * 2n >= denominator ? quotient + 1n : quotient;
  return rounded * sign;
}
