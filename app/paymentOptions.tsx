export function PaymentLogos({ checkout = false }: { checkout?: boolean }) {
  return (
    <span
      className={checkout ? "checkoutLogos" : "footerPayments"}
      role={checkout ? undefined : "group"}
      aria-label={checkout ? undefined : "Payment options"}
      aria-hidden={checkout || undefined}
    >
      <img
        src="/payments/bank-transfer.svg"
        width={60}
        height={40}
        alt={checkout ? "" : "Bank transfer"}
      />
    </span>
  );
}
