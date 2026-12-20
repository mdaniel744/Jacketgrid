import {
  Coins,
  CreditCard,
  Landmark,
  Smartphone,
  Wallet,
  WalletCards,
} from "lucide-react";
import {
  paymentLabels,
  paymentMethods,
  type PaymentMethod,
} from "../lib/model";

const cardNote =
  "Card processing is pending. No card details are needed today.";
const walletNote = "Your wallet will not be charged when you place your order.";

const options = {
  credit_card: { icon: CreditCard, note: cardNote, label: "Credit cards" },
  debit_card: { icon: WalletCards, note: cardNote, label: "Debit cards" },
  apple_pay: { icon: Smartphone, note: walletNote },
  google_pay: { icon: Wallet, note: walletNote },
  bank_transfer: {
    icon: Landmark,
    note: "Bank details are pending. Please wait for transfer instructions.",
  },
  crypto: {
    icon: Coins,
    note: "Wallet and network details are pending. Please wait before sending funds.",
    label: "Crypto",
  },
} satisfies Record<
  PaymentMethod,
  { icon: typeof CreditCard; note: string; label?: string }
>;

export const methods = paymentMethods.map((key) => {
  const option = options[key];
  return {
    key,
    icon: option.icon,
    note: option.note,
    label: "label" in option ? option.label : paymentLabels[key],
  };
});

export function FooterPayments() {
  return (
    <section className="footerPayments" aria-label="Payment methods">
      <div>
        <h3>Payment methods</h3>
        <a className="under" href="/payments">
          How payment works
        </a>
      </div>
      <ul>
        {methods.map(({ key, icon: Icon, label }) => (
          <li key={key}>
            <Icon size={18} aria-hidden="true" />
            {label}
          </li>
        ))}
      </ul>
    </section>
  );
}
