import { timeline, type Settings } from "./model";

// Each offer represents one standard item at its displayed price. Coupons,
// additional items and optional embroidery are priced separately in the cart.
export function shippingDetails(s: Settings, priceCents: number) {
  const standard = priceCents >= s.threshold ? 0 : s.standard;
  return (["standard", "express"] as const).map((service) => ({
    "@type": "OfferShippingDetails",
    name: service === "standard" ? "Standard" : "Express",
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
    shippingRate: {
      "@type": "MonetaryAmount",
      value: (service === "standard" ? standard : s.express) / 100,
      currency: s.currency,
    },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      description:
        "Business days after payment confirmation for standard items.",
      handlingTime: days([timeline.handling, timeline.handling]),
      transitTime: days(timeline[service]),
    },
  }));
}

function days([minValue, maxValue]: readonly [number, number]) {
  return { "@type": "QuantitativeValue", minValue, maxValue, unitCode: "DAY" };
}

export function standardReturns(s: Settings) {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "US",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: s.returnDays,
    returnMethod: "https://schema.org/ReturnByMail",
    returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
  };
}
