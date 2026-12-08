// Optional extra-baggage tiers offerable at flight-selection time, on top of whatever the
// fare's own class already includes (see getBaggageAllowanceKg in routePricing.js — that
// varies 7-40kg by class; this is a flat add-on regardless of class, so it lives separately
// from the fares, which come from Pricing).
import { CURRENCY_CONFIG } from './routePricing';
import { formatMoney, currencyDecimals } from '../services/pricing';

export const BAGGAGE_UPSELL_TIERS = [
    { kg: 30, priceUsd: 20 },
    { kg: 45, priceUsd: 35 },
    { kg: 60, priceUsd: 45 },
];

// Each tier with its price in the requested currency, converted at Pricing's exchange rates (`price`, the same
// currency as the fares it is added to). Without a rate (Pricing not reached yet) a tier is `available: false`.
export const getBaggageUpsellOptions = (currencyCode = 'BDT') => {
    const usd = CURRENCY_CONFIG.USD?.rate;
    const target = CURRENCY_CONFIG[currencyCode]?.rate;
    const d = currencyDecimals(currencyCode);
    return BAGGAGE_UPSELL_TIERS.map((tier) => {
        const price = currencyCode === 'USD' ? tier.priceUsd : (usd && target ? Math.round((tier.priceUsd * usd / target) * 10 ** d) / 10 ** d : null);
        return {
            ...tier,
            price,
            priceBdt: usd ? tier.priceUsd * usd : null,
            priceLabel: price == null ? '—' : formatMoney(price, currencyCode),
            available: price != null,
        };
    });
};
