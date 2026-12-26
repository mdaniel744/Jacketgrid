import { identity } from "./identity";
import type { Settings } from "./model";
export const pages = {
  about: "About us",
  contact: "Contact us",
  shipping: "Shipping & delivery",
  returns: "Returns & refunds",
  payments: "Payment & cancellation",
  sizing: "Size guide",
  care: "Garment care",
  faq: "Frequently asked questions",
  privacy: "Privacy & cookies",
  terms: "Terms & conditions",
};
export type InfoKey = keyof typeof pages;
export function isInfo(k: string): k is InfoKey {
  return Object.hasOwn(pages, k);
}
export const aliases: Record<string, InfoKey> = {
  "shipping-policy": "shipping",
  "returns-and-refunds": "returns",
  "returns-and-refunds-policy": "returns",
  "refund-policy": "returns",
  "return-policy": "returns",
  "returns-policy": "returns",
  "returns-refunds": "returns",
  "privacy-policy": "privacy",
  "terms-and-conditions": "terms",
  "terms-of-service": "terms",
  "about-us": "about",
  "contact-us": "contact",
  "payment-policy": "payments",
  "cancellation-policy": "payments",
};
export const descriptions: Record<InfoKey, string> = {
  about:
    "Explore the motorsport-inspired details behind our racing jackets, team apparel and accessories, from number patches to custom embroidery.",
  contact:
    "Contact our team about an order, jacket fit, embroidery, delivery or a return. Send a message without signing in.",
  shipping:
    "Compare standard and express US shipping, free delivery thresholds and handling times. See how custom embroidery affects your estimated arrival.",
  returns:
    "Find out which jackets can be returned, who pays postage, how to exchange a size and when to expect a refund. Get help with embroidery errors.",
  payments:
    "Learn how to pay by bank transfer using your emailed invoice, track an order and request a change or cancellation.",
  sizing:
    "Measure your chest, sleeves and favorite jacket. Use product size charts to compare the fit of different racing jackets.",
  care: "Learn how to store racing jackets, protect embroidery and follow fabric-specific care instructions.",
  faq: "Find answers about guest orders, tracking links, custom embroidery, jacket sizing, shipping charges and returns.",
  privacy:
    "Learn what information the store saves, how the session cookie works, and how to request access, correction or deletion.",
  terms:
    "Read the store terms for guest checkout, jacket personalization, order totals and reviews.",
};
const jacketGridContact = {
  contact: "support@jacketgrid.com",
  phone: "+1 (979) 353-2919",
  address: "69 N Main St, Sheridan, WY 82801, United States",
};
export const policyDefaults = {
  ...jacketGridContact,
  shipsFrom: jacketGridContact.address,
  legal: "Business name pending",
  supportHours: "",
  profileConfirmed: false,
  refundDays: 5,
  mailDays: 14,
};
export function storeSettings(raw: Partial<Settings>): Settings {
  const old = { ...raw };
  if (old.legal === "Turn 27 • Demo storefront") delete old.legal;
  if (!old.profileConfirmed && old.legal === "Turn 27 Motorsport Apparel LLC")
    delete old.legal;
  if (
    old.contact === "hello@turn27.example" ||
    old.contact === "support@turn27.example" ||
    old.contact === "support@jacketgrid.example"
  )
    delete old.contact;
  if (!old.profileConfirmed) {
    if (["+1 (704) 555-0127", "+1 (704) 555-0148"].includes(old.phone ?? ""))
      delete old.phone;
    if (
      old.address ===
        "27 Example Speedway, Suite 27, Charlotte, NC 28202, United States" ||
      old.address ===
        "100 Example Avenue, Suite 200, Charlotte, NC 28202, United States"
    )
      delete old.address;
    if (old.supportHours === "Monday–Friday, 9 am–5 pm Eastern time")
      delete old.supportHours;
  }
  if (old.brand === "Turn 27") old.brand = identity.brand;
  if (old.logo === "TURN 27") old.logo = identity.logo;
  return { ...identity, ...policyDefaults, ...old } as Settings;
}
export function hasSampleDetails(
  s: Pick<Settings, "legal" | "address" | "contact" | "phone" | "supportHours">,
) {
  return (
    !s.legal.trim() ||
    !s.address.trim() ||
    !s.supportHours.trim() ||
    s.legal === policyDefaults.legal ||
    /\bexample\b|\bdemo\b/i.test(s.legal + " " + s.contact + " " + s.address) ||
    /\.(test|invalid|localhost)$/i.test(s.contact) ||
    /55501\d\d$/.test(s.phone.replace(/\D/g, "")) ||
    s.phone.replace(/\D/g, "").length < 7
  );
}
export function confirmed(s: Settings) {
  return s.profileConfirmed && !hasSampleDetails(s);
}
// Publish only the supplied JacketGrid contact details while admin edits are
// still drafts. Legal name, hours and merchant verification stay separate.
export function publicSettings(s: Settings): Settings {
  if (confirmed(s)) return s;
  return {
    ...s,
    legal: "",
    contact: "",
    phone: "",
    address: "",
    supportHours: "",
    shipsFrom: s.brand === identity.brand ? policyDefaults.shipsFrom : "",
    ...(s.brand === identity.brand ? jacketGridContact : {}),
    profileConfirmed: false,
  };
}
export const topics = [
  "Order or delivery",
  "Return or exchange",
  "Damaged or incorrect item",
  "Change or cancel an order",
  "Sizing and products",
  "Embroidery",
  "Privacy request",
  "Other",
] as const;
export const helpPath = (topic: (typeof topics)[number]) =>
  "/contact?topic=" + encodeURIComponent(topic) + "#message";
const previousPayments =
  "Choose a credit card, debit card, Apple Pay, Google Pay, bank transfer or cryptocurrency at checkout. We save your preference when you place an order. No payment is taken.";

export const paymentsIntro =
  "We accept bank transfers only. After you place an order, our team prepares and emails your invoice with the total in USD, our bank details and your payment reference. We begin processing once we receive your transfer.";

// Replace only the original seed paragraphs. Preserve customized wording.
const priorCopy: Record<string, string> = {
  about:
    "A number on a sleeve can say as much as a name. Turn 27 takes the colors and details of six fictional racing teams out of the paddock and into everyday clothing. These are fashion pieces for fans, not protective equipment.",
  shipping:
    "We deliver to US addresses in this preview. We pack the entire order together, so personalized pieces determine when the box leaves. Delivery dates skip Saturdays and Sundays.",
  returns:
    "Keep standard pieces unworn with their tags. Use the private link on your confirmation or your account to request a return or exchange. For a defect, choose Defect support and describe the problem, including on personalized goods.",
  payments:
    "Checkout shows prices, promotions, personalization, shipping and any configured tax before you place your order.",
  faq: "Can I shop without signing up? Yes. Save the tracking link on your confirmation. Can I change embroidered text? Edit it in your bag before placing your order. Will I be charged? No. This is a local simulation and never asks for payment details.",
  privacy:
    "This private demo stores orders, saved items, sessions, inquiries and anonymous interaction types in a local database. Use fictional contact information. No advertising trackers or external email services are connected.",
  terms:
    "This catalog combines original concepts with independent jacket references. Inventory and checkout are simulated. This preview does not form a sales contract. No money changes hands and no orders ship.",
};
const storeCopy: Record<string, string> = {
  about:
    "At JacketGrid, you can start with the racing team you follow or the jacket you wear most. Explore embroidered racing jackets, contrast-sleeve varsity styles, cropped bombers and lightweight windbreakers.",
  shipping:
    "Choose standard or express shipping for the whole bag. The delivery estimate starts when payment is confirmed.",
  returns:
    "Open your order to see which requests are available for each item. Please wait for instructions before mailing anything back.",
  payments: paymentsIntro,
  faq: "Check out as a guest or sign in to keep your orders together. Save your private order link after checkout so you can return to the order from another device.",
  privacy:
    "This page explains what the store saves when you browse, create an account, place an order or ask for help.",
  terms:
    "You can browse the collection and place an order without an account. Keep your sign-in details and private order links confidential.",
  sizing:
    "Measure your chest at the widest point with the tape level. Lay a similar garment flat. Measure armpit to armpit, shoulder seam to seam, the back from neck to hem and the sleeve from shoulder seam to cuff. Open Size guide on your chosen style for its chart.",
  care: "Read the care instructions on each product. Store jackets on broad hangers, air them away from direct sun and avoid ironing prints or embroidery.",
};
export function storePolicies(raw: Record<string, string> = {}) {
  const policies = { ...storeCopy, ...raw };
  if (
    raw.payments?.trim() === previousPayments ||
    raw.payments?.trim() ===
      "Choose bank transfer, credit card or cryptocurrency at checkout. Placing your order saves your payment preference and leaves the balance unpaid."
  )
    policies.payments = paymentsIntro;
  for (const [key, previous] of Object.entries(priorCopy)) {
    if (raw[key]?.trim() === previous) policies[key] = storeCopy[key];
  }
  if (
    [
      "Turn 27 brings racing colors, embroidered crests and car numbers to everyday jackets, caps and pit crew apparel.",
      "Turn 27 is a racing jacket store for fans who follow a favorite car, from the Corvette C1 to the Subaru rally team. We also carry embroidered caps, pit crew shirts and vests. Turn 27 Originals brings our six fictional teams together in one collection.",
    ].includes(raw.about?.trim())
  )
    policies.about = storeCopy.about;
  return policies;
}
