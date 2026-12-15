export const MONEY_SCALE = 2;
export const RATE_SCALE = 8;
const RATE_POW_WORK_SCALE = 16;

const DECIMAL_RE = /^(-)?(\d+)(?:\.(\d+))?$/;
const RATE_RE = /^(-)?(\d+)(?:\.(\d+))?%$/;

function pow10(exp: number): bigint {
  if (exp <= 0) {
    return 1n;
  }
  return 10n ** BigInt(exp);
}

/**
 * Exact arbitrary-precision base-10 decimal backed by BigInt.
 * Represents the value: unscaled * 10^(-scale), where scale >= 0.
 * Avoids IEEE 754 binary floating-point rounding drift completely.
 */
export class Decimal {
  readonly unscaled: bigint;
  readonly scale: number;

  static readonly ZERO = new Decimal(0n, 0);
  static readonly ONE = new Decimal(1n, 0);

  constructor(unscaled: bigint, scale = 0) {
    if (!Number.isInteger(scale) || scale < 0) {
      throw new RangeError(`Decimal scale must be a non-negative integer, got ${scale}`);
    }
    this.unscaled = unscaled === 0n ? 0n : unscaled;
    this.scale = scale;
  }

  static fromBigInt(value: bigint): Decimal {
    return new Decimal(value, 0);
  }

  static fromString(raw: string): Decimal {
    const match = DECIMAL_RE.exec(raw);
    if (!match) {
      throw new Error(`Invalid decimal literal: "${raw}"`);
    }
    const negative = match[1] === "-";
    const intPart = match[2] ?? "0";
    const fracPart = match[3] ?? "";
    const digits = BigInt(intPart + fracPart);
    return new Decimal(negative && digits !== 0n ? -digits : digits, fracPart.length);
  }

  static fromMoneyString(raw: string): Decimal {
    return Decimal.fromString(raw).roundHalfEven(MONEY_SCALE);
  }

  static fromRateString(raw: string): Decimal {
    const match = RATE_RE.exec(raw);
    if (!match) {
      throw new Error(`Invalid rate literal: "${raw}"`);
    }
    const negative = match[1] === "-";
    const intPart = match[2] ?? "0";
    const fracPart = match[3] ?? "";
    const digits = BigInt(intPart + fracPart);
    const scale = fracPart.length + 2;
    const dec = new Decimal(negative && digits !== 0n ? -digits : digits, scale);
    return scale > RATE_SCALE ? dec.roundHalfEven(RATE_SCALE) : dec;
  }

  isZero(): boolean {
    return this.unscaled === 0n;
  }

  isNegative(): boolean {
    return this.unscaled < 0n;
  }

  negate(): Decimal {
    return this.unscaled === 0n ? new Decimal(0n, this.scale) : new Decimal(-this.unscaled, this.scale);
  }

  /**
   * Rounds to targetScale using IEEE 754 roundTiesToEven (banker's rounding).
   */
  roundHalfEven(targetScale: number): Decimal {
    if (!Number.isInteger(targetScale) || targetScale < 0) {
      throw new RangeError(`targetScale must be a non-negative integer, got ${targetScale}`);
    }
    if (targetScale === this.scale) {
      return this;
    }
    if (targetScale > this.scale) {
      return new Decimal(this.unscaled * pow10(targetScale - this.scale), targetScale);
    }
    const factor = pow10(this.scale - targetScale);
    const negative = this.unscaled < 0n;
    const absVal = negative ? -this.unscaled : this.unscaled;
    let quotient = absVal / factor;
    const remainder = absVal % factor;
    const twiceRem = remainder * 2n;
    if (twiceRem > factor || (twiceRem === factor && quotient % 2n !== 0n)) {
      quotient += 1n;
    }
    return new Decimal(negative && quotient !== 0n ? -quotient : quotient, targetScale);
  }

  add(other: Decimal): Decimal {
    if (this.scale === other.scale) {
      return new Decimal(this.unscaled + other.unscaled, this.scale);
    }
    const target = Math.max(this.scale, other.scale);
    const left = this.unscaled * pow10(target - this.scale);
    const right = other.unscaled * pow10(target - other.scale);
    return new Decimal(left + right, target);
  }

  sub(other: Decimal): Decimal {
    return this.add(other.negate());
  }

  mul(other: Decimal): Decimal {
    return new Decimal(this.unscaled * other.unscaled, this.scale + other.scale);
  }

  mulBigInt(factor: bigint): Decimal {
    return new Decimal(this.unscaled * factor, this.scale);
  }

  /**
   * Exact single-step division rounded directly to targetScale with roundTiesToEven
   * (avoids double-rounding).
   */
  div(other: Decimal, targetScale: number): Decimal {
    if (other.unscaled === 0n) {
      throw new Error("Division by zero");
    }
    const negative = (this.unscaled < 0n) !== (other.unscaled < 0n);
    const absA = this.unscaled < 0n ? -this.unscaled : this.unscaled;
    const absB = other.unscaled < 0n ? -other.unscaled : other.unscaled;
    const shift = other.scale + targetScale - this.scale;
    const numerator = shift >= 0 ? absA * pow10(shift) : absA;
    const denominator = shift >= 0 ? absB : absB * pow10(-shift);
    let quotient = numerator / denominator;
    const remainder = numerator % denominator;
    const twiceRem = remainder * 2n;
    if (twiceRem > denominator || (twiceRem === denominator && quotient % 2n !== 0n)) {
      quotient += 1n;
    }
    return new Decimal(negative && quotient !== 0n ? -quotient : quotient, targetScale);
  }

  divBigInt(divisor: bigint, targetScale: number): Decimal {
    if (divisor === 0n) {
      throw new Error("Division by zero");
    }
    return this.div(Decimal.fromBigInt(divisor), targetScale);
  }

  /**
   * Non-negative integer exponentiation via binary exponentiation.
   * Any intermediate product exceeding max(targetScale, 16) fractional digits is
   * rounded to that working scale via roundTiesToEven; the final value is then
   * rounded to targetScale. Guards integer-part growth via maxBits.
   */
  pow(exponent: bigint, targetScale: number, maxBits = 1_000_000n): Decimal {
    if (exponent < 0n) {
      throw new Error("Negative exponent is not supported");
    }
    if (exponent === 0n) {
      return Decimal.ONE;
    }
    if (this.unscaled === 0n) {
      return Decimal.ZERO;
    }
    const workScale = Math.max(targetScale, RATE_POW_WORK_SCALE);
    const workLimitBits = maxBits + BigInt(Math.ceil(workScale * Math.LOG2E * Math.LN10)) + 64n;

    // Fast pre-check on magnitude when |this| > 1 to avoid huge intermediate BigInts.
    const absUnscaled = this.unscaled < 0n ? -this.unscaled : this.unscaled;
    const scalePow = pow10(this.scale);
    if (absUnscaled > scalePow) {
      const approxLog2 = (n: bigint): number => {
        const bits = BigInt(n.toString(2).length);
        const shift = bits > 53n ? bits - 53n : 0n;
        return Number(shift) + Math.log2(Number(n >> shift));
      };
      const log2Base = approxLog2(absUnscaled) - approxLog2(scalePow);
      if (log2Base > 0 && log2Base * Number(exponent) > Number(maxBits) + 1) {
        throw new Error(`Exponentiation result exceeds maximum supported bit width (${maxBits})`);
      }
    }

    const checkBits = (d: Decimal): void => {
      const mag = d.unscaled < 0n ? -d.unscaled : d.unscaled;
      if (mag > 0n && BigInt(mag.toString(2).length) > workLimitBits) {
        throw new Error(`Exponentiation result exceeds maximum supported bit width (${maxBits})`);
      }
    };

    let base: Decimal = this;
    let result: Decimal = Decimal.ONE;
    let exp = exponent;
    while (exp > 0n) {
      if ((exp & 1n) === 1n) {
        result = result.mul(base);
        if (result.scale > workScale) {
          result = result.roundHalfEven(workScale);
        }
        checkBits(result);
      }
      exp >>= 1n;
      if (exp > 0n) {
        base = base.mul(base);
        if (base.scale > workScale) {
          base = base.roundHalfEven(workScale);
        }
        checkBits(base);
      }
    }
    const finalVal = result.scale > targetScale ? result.roundHalfEven(targetScale) : result;
    const finalMag = finalVal.unscaled < 0n ? -finalVal.unscaled : finalVal.unscaled;
    const finalInt = finalVal.scale > 0 ? finalMag / pow10(finalVal.scale) : finalMag;
    if (finalInt > 0n && BigInt(finalInt.toString(2).length) > maxBits) {
      throw new Error(`Exponentiation result exceeds maximum supported bit width (${maxBits})`);
    }
    return finalVal;
  }

  cmp(other: Decimal): -1 | 0 | 1 {
    const target = Math.max(this.scale, other.scale);
    const left = this.unscaled * pow10(target - this.scale);
    const right = other.unscaled * pow10(target - other.scale);
    if (left < right) return -1;
    if (left > right) return 1;
    return 0;
  }

  equals(other: Decimal): boolean {
    return this.cmp(other) === 0;
  }

  toFixed(decimals: number): string {
    const rounded = this.roundHalfEven(decimals);
    const negative = rounded.unscaled < 0n;
    const digits = (negative ? -rounded.unscaled : rounded.unscaled).toString();
    const sign = negative ? "-" : "";
    if (decimals === 0) {
      return `${sign}${digits}`;
    }
    const padded = digits.padStart(decimals + 1, "0");
    const split = padded.length - decimals;
    return `${sign}${padded.slice(0, split)}.${padded.slice(split)}`;
  }

  formatMoney(): string {
    return this.toFixed(MONEY_SCALE);
  }

  formatRate(): string {
    // Multiply by 100 to display as a percentage with trailing fractional zeros trimmed.
    const normalized = this.scale > RATE_SCALE ? this.roundHalfEven(RATE_SCALE) : this;
    const pct =
      normalized.scale >= 2
        ? new Decimal(normalized.unscaled, normalized.scale - 2)
        : new Decimal(normalized.unscaled * pow10(2 - normalized.scale), 0);
    const raw = pct.toFixed(pct.scale);
    if (!raw.includes(".")) {
      return `${raw}%`;
    }
    const trimmed = raw.replace(/0+$/, "").replace(/\.$/, "");
    return `${trimmed}%`;
  }

  toString(): string {
    return this.toFixed(this.scale);
  }
}
