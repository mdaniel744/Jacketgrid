import { paymentMethods, type PaymentMethod } from "../lib/model";

const logos = {
  visa: "Visa",
  mastercard: "Mastercard",
  "apple-pay": "Apple Pay",
  "google-pay": "Google Pay",
  "bank-transfer": "Bank transfer",
  crypto: "Cryptocurrency",
} as const;
type Logo = keyof typeof logos;

const cards = {
  marks: ["visa", "mastercard"],
  note: "Card processing is pending. No card details are needed today.",
} as const;
const walletNote = "Your wallet will not be charged when you place your order.";

const options = {
  credit_card: cards,
  debit_card: cards,
  apple_pay: { marks: ["apple-pay"], note: walletNote },
  google_pay: { marks: ["google-pay"], note: walletNote },
  bank_transfer: {
    marks: ["bank-transfer"],
    note: "Bank details are pending. Please wait for transfer instructions.",
  },
  crypto: {
    marks: ["crypto"],
    note: "Wallet and network details are pending. Please wait before sending funds.",
  },
} satisfies Record<PaymentMethod, { marks: readonly Logo[]; note: string }>;

export const methods = paymentMethods.map((key) => ({ key, ...options[key] }));
const footerMarks = [...new Set(methods.flatMap(({ marks }) => [...marks]))];

export function PaymentLogos({ method }: { method?: PaymentMethod }) {
  const marks = method ? options[method].marks : footerMarks;
  return (
    <span
      className={method ? "checkoutLogos" : "footerPayments"}
      role={method ? undefined : "group"}
      aria-label={method ? undefined : "Payment options"}
      aria-hidden={method ? true : undefined}
    >
      {marks.map((mark) => (
        <img
          key={mark}
          src={"/payments/" + mark + ".svg"}
          width={60}
          height={40}
          alt={method ? "" : logos[mark]}
        />
      ))}
    </span>
  );
}
