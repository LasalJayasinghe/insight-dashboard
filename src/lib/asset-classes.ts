/**
 * Client mirror of the backend's AssetClassRegistry (dot-net-app/Application/Services/Assets), also served
 * at GET /api/asset-classes. Kept static so forms render instantly; update both when a class is added.
 */
export type PortfolioType = "Stocks" | "Crypto" | "Metals" | "Forex";
export type AssetClassKey = "stocks" | "crypto" | "metals" | "forex";

export interface AssetInstrument {
  symbol: string;
  name: string;
}

export interface AssetClassInfo {
  type: PortfolioType;
  /** Numeric enum value the create endpoint takes. */
  typeId: number;
  key: AssetClassKey;
  label: string;
  /** Base currencies a portfolio of this class may use; the first is the default. */
  baseCurrencies: string[];
  quantityUnit: string;
  /** Fee used when a trade doesn't state one (CSE uses its fixed 1.12% charges instead). */
  defaultFeeRate: number;
  /** Fixed instrument list (metals / forex); empty = pick from the market's symbols. */
  instruments: AssetInstrument[];
  /** Tailwind background class for allocation bars and dots. */
  swatch: string;
  blurb: string;
}

export const GRAMS_PER_TROY_OUNCE = 31.1034768;

const CURRENCIES: AssetInstrument[] = [
  { symbol: "USD", name: "US Dollar" },
  { symbol: "EUR", name: "Euro" },
  { symbol: "GBP", name: "British Pound" },
  { symbol: "AUD", name: "Australian Dollar" },
  { symbol: "CAD", name: "Canadian Dollar" },
  { symbol: "NZD", name: "New Zealand Dollar" },
  { symbol: "JPY", name: "Japanese Yen" },
  { symbol: "CHF", name: "Swiss Franc" },
  { symbol: "SGD", name: "Singapore Dollar" },
  { symbol: "INR", name: "Indian Rupee" },
  { symbol: "CNY", name: "Chinese Yuan" },
  { symbol: "AED", name: "UAE Dirham" },
  { symbol: "SAR", name: "Saudi Riyal" },
  { symbol: "QAR", name: "Qatari Riyal" },
  { symbol: "KWD", name: "Kuwaiti Dinar" },
];

export const ASSET_CLASSES: AssetClassInfo[] = [
  {
    type: "Stocks",
    typeId: 1,
    key: "stocks",
    label: "Stocks",
    baseCurrencies: ["LKR"],
    quantityUnit: "shares",
    defaultFeeRate: 0,
    instruments: [],
    swatch: "bg-primary",
    blurb: "CSE shares, priced from the live trade summary.",
  },
  {
    type: "Crypto",
    typeId: 2,
    key: "crypto",
    label: "Crypto",
    baseCurrencies: ["USDT"],
    quantityUnit: "coins",
    defaultFeeRate: 0.001,
    instruments: [],
    swatch: "bg-accent",
    blurb: "Binance spot coins, priced live.",
  },
  {
    type: "Metals",
    typeId: 3,
    key: "metals",
    label: "Gold & Silver",
    baseCurrencies: ["LKR", "USD"],
    quantityUnit: "troy oz",
    defaultFeeRate: 0,
    instruments: [
      { symbol: "XAU", name: "Gold" },
      { symbol: "XAG", name: "Silver" },
    ],
    swatch: "bg-warning",
    blurb: "Gold (XAU) and silver (XAG) in troy ounces, priced from COMEX futures.",
  },
  {
    type: "Forex",
    typeId: 4,
    key: "forex",
    label: "Forex",
    baseCurrencies: ["LKR", "USD"],
    quantityUnit: "units",
    defaultFeeRate: 0,
    instruments: CURRENCIES,
    swatch: "bg-success",
    blurb: "Foreign currency you hold, valued at today's exchange rate.",
  },
];

export const assetClassOf = (typeOrKey: string | undefined | null): AssetClassInfo =>
  ASSET_CLASSES.find((c) => c.type === typeOrKey || c.key === typeOrKey) ?? ASSET_CLASSES[0];
