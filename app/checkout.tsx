"use client";
import { orderPrefix } from "../lib/identity";
import { previewSource } from "../lib/originals";
import { LetterPhoto } from "./stitch";
import { topics } from "../lib/policies";
import { PaymentLogos } from "./paymentOptions";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Check,
  Truck,
  Zap,
  Copy,
  Printer,
  Clock3,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  type Address,
  type CustomerOrder as Order,
  type Quote,
  orderPayment,
  money,
  shippingWindow,
  embroiderySummary,
  paymentLabels,
  reviewedOrder,
  slug,
  link,
} from "../lib/model";
import {
  api,
  BusinessContact,
  track,
  Coupon,
  Totals,
  useShop,
  Empty,
  bagIssues,
} from "./client";

const stateNames =
  "AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming".split(
    "|",
  );
export function AddressFields({
  a,
  prefix = "shipping",
}: {
  a?: Address;
  prefix?: string;
}) {
  return (
    <div className="formgrid">
      <label className="span">
        Full name
        <input
          name={prefix + "name"}
          autoComplete={prefix + " name"}
          required
          minLength={2}
          pattern={".*\\S.*\\S.*"}
          maxLength={90}
          defaultValue={a?.name}
        />
      </label>
      <label className="span">
        Street address
        <input
          name={prefix + "street"}
          autoComplete={prefix + " address-line1"}
          required
          minLength={3}
          maxLength={160}
          defaultValue={a?.street}
        />
      </label>
      <label>
        Apartment or suite <span>(optional)</span>
        <input
          name={prefix + "unit"}
          autoComplete={prefix + " address-line2"}
          maxLength={50}
          defaultValue={a?.unit}
        />
      </label>
      <label>
        City
        <input
          name={prefix + "city"}
          autoComplete={prefix + " address-level2"}
          required
          minLength={2}
          maxLength={90}
          defaultValue={a?.city}
        />
      </label>
      <label>
        State
        <select
          required
          name={prefix + "state"}
          autoComplete={prefix + " address-level1"}
          defaultValue={a?.state || ""}
        >
          <option value="" disabled>
            Select state
          </option>
          {stateNames.map((x) => (
            <option key={x} value={x.slice(0, 2)}>
              {x.slice(3)}
            </option>
          ))}
        </select>
      </label>
      <label>
        ZIP code
        <input
          name={prefix + "zip"}
          inputMode="numeric"
          required
          autoComplete={prefix + " postal-code"}
          pattern="[0-9]{5}(-[0-9]{4})?"
          title="Enter a 5-digit ZIP code or ZIP+4."
          maxLength={10}
          defaultValue={a?.zip}
        />
      </label>
      <input type="hidden" name={prefix + "country"} value="US" />
    </div>
  );
}
function address(d: FormData, prefix = "shipping"): Address {
  const v = (key: string) => String(d.get(prefix + key) || "").trim();
  return {
    name: v("name"),
    street: v("street"),
    unit: v("unit"),
    city: v("city"),
    state: v("state"),
    zip: v("zip"),
    country: "US",
  };
}
function AddressText({ a }: { a: Address }) {
  return (
    <address>
      {a.name}
      <br />
      {a.street}
      {a.unit && ", " + a.unit}
      <br />
      {a.city}, {a.state} {a.zip}, US
    </address>
  );
}
export function Lines({ q }: { q: Quote }) {
  const { c } = useShop(),
    m = (x: number) =>
      money(x, {
        currency: q.currency || c.settings.currency,
        locale: c.settings.locale,
      });
  return (
    <div className="checkoutLines">
      {q.lines.map((x, i) => (
        <div className="checkoutLine" key={i}>
          <span className="orderPreview">
            {x.custom ? (
              <LetterPhoto
                thumbnail
                id={x.id}
                shot={{
                  src: x.image,
                  alt: x.name,
                  title: x.name + " · " + x.color,
                }}
                custom={x.custom}
              />
            ) : (
              <img
                src={previewSource(x.image, "thumb")}
                title={x.name + " · " + x.color}
                alt=""
              />
            )}
          </span>
          <div>
            <b>{x.name}</b>
            <small>
              {x.color} / {x.size} · Qty {x.qty}
            </small>
            {x.custom && (
              <small>
                {embroiderySummary(x.custom)} · +{m(x.fee * x.qty)}
              </small>
            )}
          </div>
          <b>{m((x.price + x.fee) * x.qty)}</b>
        </div>
      ))}
    </div>
  );
}
const steps = ["Address", "Delivery & payment", "Review"];
type ContactDetails = {
  email: string;
  phone?: string;
  address: Address;
  billing: Address;
};
function ReceiptAddresses({ details }: { details: ContactDetails }) {
  return (
    <div className="receiptAddresses">
      <div>
        <h3>Contact</h3>
        <div>
          {details.email}
          {details.phone && <div>{details.phone}</div>}
        </div>
      </div>
      <div>
        <h3>Ship to</h3>
        <AddressText a={details.address} />
      </div>
      <div>
        <h3>Billing</h3>
        {JSON.stringify(details.address) === JSON.stringify(details.billing) ? (
          "Same as shipping"
        ) : (
          <AddressText a={details.billing} />
        )}
      </div>
    </div>
  );
}
export function Checkout({ a }: { a?: Address }) {
  const { s, c, busy, update } = useShop(),
    q = s.quote,
    r = c.settings;
  const [same, setSame] = useState(true),
    [step, setStep] = useState(0),
    [details, setDetails] = useState<ContactDetails>(),
    [reviewed, record] = useState(""),
    [error, warn] = useState(""),
    [posting, wait] = useState(false),
    key = useRef(""),
    heading = useRef<HTMLOListElement>(null),
    locked = useRef(false);
  useEffect(() => {
    track("checkout-start");
  }, []);
  function go(n: number) {
    warn("");
    setStep(n);
    requestAnimationFrame(() => {
      heading.current?.scrollIntoView({ block: "start" });
      heading.current?.focus({ preventScroll: true });
    });
  }
  if (!q.lines.length) return <Empty name="Your bag is empty" />;
  const issue = bagIssues(q).find(Boolean),
    summary = reviewedOrder(s.cart, q),
    stale = step === 2 && reviewed !== summary,
    count = q.lines.reduce((n, x) => n + x.qty, 0);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || locked.current || posting || issue || stale) return;
    if (step === 0) {
      const d = new FormData(e.currentTarget),
        ship = address(d),
        phone = String(d.get("phone") || "").trim();
      if (phone && !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))
        return warn(
          "Enter a phone number with 7 to 15 digits or leave it blank.",
        );
      const bill = same ? ship : address(d, "billing");
      if (
        [ship, bill].some(
          (v) =>
            v.name.length < 2 ||
            v.city.length < 2 ||
            v.street.length < 3 ||
            !v.state,
        )
      )
        return warn("Check your full name, street address, city and state.");
      setDetails({
        address: ship,
        billing: bill,
        email: String(d.get("email")).trim(),
        phone: phone || undefined,
      });
      go(1);
      return;
    }
    if (!details) return go(0);
    if (step === 1) {
      record(summary);
      go(2);
      return;
    }
    locked.current = true;
    wait(true);
    warn("");
    try {
      key.current ||= crypto.randomUUID();
      const res = await api<{ url: string }>({
        action: "checkout",
        ...details,
        paymentMethod: orderPayment,
        attempt: key.current,
        total: q.total,
        expected: reviewed,
        express: q.express,
      });
      location.replace(res.url);
    } catch (err) {
      warn(
        err instanceof TypeError || err instanceof SyntaxError
          ? "We couldn't confirm the result. Check your orders or retry here with the same details."
          : (err as Error).message,
      );
      wait(false);
      locked.current = false;
    }
  }
  const disabled = busy || posting;
  const controls = (
    <div className="checkoutActions">
      {issue && (
        <p role="alert" className="error">
          {issue}{" "}
          <a className="under" href="/cart">
            Edit bag
          </a>
        </p>
      )}
      {stale && (
        <p role="alert">
          Your bag changed.{" "}
          <button className="under" type="button" onClick={() => go(1)}>
            Review your choices
          </button>
        </p>
      )}
      {error && (
        <p role="alert" className="error">
          {error}{" "}
          {step === 2 && (
            <a className="under" href="/track" target="_blank" rel="noreferrer">
              Check order status
            </a>
          )}
        </p>
      )}
      <button
        type="submit"
        form="checkout"
        className="btn full"
        disabled={disabled || !!issue || stale}
      >
        {posting
          ? "Placing order…"
          : step === 0
            ? "Continue to delivery"
            : step === 1
              ? "Review order"
              : "Place order · " + money(q.total, r)}
        {!posting && <ArrowRight size={19} />}
      </button>
      {step === 2 && (
        <small className="chargeNotice">
          We&rsquo;ll email your invoice and bank transfer instructions to{" "}
          {details?.email}.
        </small>
      )}
      {step > 0 ? (
        <button
          className="checkoutBack"
          type="button"
          onClick={() => go(step - 1)}
          disabled={disabled}
        >
          <ArrowLeft size={15} />
          {step === 1 ? "Back to address" : "Back to delivery & payment"}
        </button>
      ) : (
        <a href="/cart" className="checkoutBack">
          <ArrowLeft size={15} />
          Return to bag
        </a>
      )}
    </div>
  );
  return (
    <div className="commerceFlow">
      <ol
        className="checkoutSteps"
        aria-label="Checkout progress"
        ref={heading}
        tabIndex={-1}
      >
        {steps.map((label, i) => (
          <li
            key={label}
            className={step >= i ? "reached" : ""}
            aria-current={step === i ? "step" : undefined}
          >
            <button
              type="button"
              disabled={step <= i || disabled}
              onClick={() => go(i)}
            >
              <span>{step > i ? <Check size={14} /> : "0" + (i + 1)}</span>
              {label}
            </button>
          </li>
        ))}
      </ol>
      <div className="checkout flowGrid">
        <section>
          <form id="checkout" onSubmit={submit}>
            <fieldset hidden={step !== 0} disabled={step !== 0 || posting}>
              <div className="flowTitle">
                <h2>Contact</h2>
                {!s.user && (
                  <a href="/account" className="under">
                    Sign in
                  </a>
                )}
              </div>
              {!s.user && (
                <p className="flowIntro">
                  Check out as a guest or sign in to save this order to your
                  account.
                </p>
              )}
              <div className="formgrid">
                <label>
                  Email address
                  <input
                    name="email"
                    required
                    maxLength={150}
                    type="email"
                    defaultValue={s.user?.email}
                    autoComplete="email"
                  />
                </label>
                <label>
                  Phone <span>(optional)</span>
                  <input
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    maxLength={24}
                    pattern="[+]?[0-9 \(\).\x2d]{7,24}"
                    title="Enter a phone number with 7 to 15 digits."
                  />
                </label>
              </div>
              <div className="flowTitle shippingTitle">
                <h2>Shipping address</h2>
                <small>United States</small>
              </div>
              <AddressFields a={a} />
              <label className="check sameBilling">
                <input
                  type="checkbox"
                  name="same"
                  checked={same}
                  onChange={(e) => setSame(e.target.checked)}
                />
                Use this address for billing
              </label>
              <fieldset hidden={same} disabled={same}>
                <h2>Billing address</h2>
                <AddressFields prefix="billing" />
              </fieldset>
            </fieldset>
            <fieldset hidden={step !== 1} disabled={step !== 1 || posting}>
              <h2>Delivery</h2>
              {([false, true] as const).map((express) => {
                const Icon = express ? Zap : Truck;
                return (
                  <label className="flowOption" key={String(express)}>
                    <input
                      type="radio"
                      name="delivery"
                      value={express ? "express" : "standard"}
                      checked={q.express === express}
                      disabled={busy}
                      onChange={() => update({ action: "quote", express })}
                    />
                    <Icon size={21} />
                    <span>
                      {express ? "Express" : "Standard"}
                      <small>
                        {shippingWindow(express, q.slow ? c.rules.days : 0)}
                      </small>
                    </span>
                    <b>
                      {express
                        ? money(r.express, r)
                        : q.free
                          ? money(r.standard, r)
                          : "Free"}
                    </b>
                  </label>
                );
              })}
              {q.slow && <small>Includes time for embroidery.</small>}
              <h2>Payment method</h2>
              <label className="flowOption bankTransferOption">
                <input
                  type="radio"
                  name="paymentMethod"
                  value={orderPayment}
                  checked
                  readOnly
                />
                <span>
                  <b>Bank transfer</b>
                  <small>
                    After you place your order, our team will prepare and email
                    an invoice with the bank details, exact total and payment
                    reference. We start processing once we receive your
                    transfer.
                  </small>
                </span>
                <PaymentLogos checkout />
              </label>
            </fieldset>
            {step === 2 && details && (
              <div id="reviewDetails">
                <div className="flowTitle">
                  <h2>Review your details</h2>
                  <button
                    disabled={disabled}
                    className="under"
                    type="button"
                    onClick={() => go(0)}
                  >
                    Edit
                  </button>
                </div>
                <ReceiptAddresses details={details} />
                <div className="flowTitle shippingTitle">
                  <h2>Delivery &amp; payment</h2>
                  <button
                    disabled={disabled}
                    type="button"
                    className="under reviewEditPayment"
                    onClick={() => go(1)}
                  >
                    Edit
                  </button>
                </div>
                <div className="reviewMethod">
                  <Truck size={21} />
                  <span>
                    <b>{q.express ? "Express" : "Standard"} shipping</b>
                    <small>{q.eta}</small>
                  </span>
                </div>
                <div className="reviewMethod">
                  <Clock3 size={21} />
                  <span>
                    <b>Bank transfer</b>
                    <small>
                      Use the order number on your invoice as the transfer
                      reference.
                    </small>
                  </span>
                </div>
                {q.slow && (
                  <p>
                    Please check the spelling and placement of each embroidery
                    design before placing your order.
                  </p>
                )}
              </div>
            )}
          </form>
          {step !== 2 && controls}
        </section>
        <aside>
          <div className="flowTitle">
            <h2>
              Order summary <span>({count})</span>
            </h2>
            <a href="/cart" className="under">
              Edit bag
            </a>
          </div>
          <Lines q={q} />
          {step !== 2 && <Coupon express={q.express} />}
          <Totals q={q} showDelivery={step !== 2} />
          <p className="checkoutReturns">
            Request a return within {r.returnDays} days of delivery for standard
            items. You pay return postage for a change of mind or fit.{" "}
            {q.slow && (
              <strong>
                Personalized items qualify only for defects or order errors.
              </strong>
            )}
          </p>
          {step === 2 && controls}
          <nav className="checkoutPolicies" aria-label="Order help">
            {[
              ["/shipping", "Shipping"],
              ["/returns", "Returns & refunds"],
              ["/payments", "Payment & cancellation"],
              ["/terms", "Terms & conditions"],
              ["/privacy", "Privacy policy"],
              ["/contact", "Contact us"],
            ].map(([href, label]) => (
              <a
                key={href}
                className="under"
                href={href}
                target="_blank"
                rel="noreferrer"
              >
                {label}
              </a>
            ))}
          </nav>
          {r.contact && (
            <details className="checkoutSupport">
              <summary>Business contact details</summary>
              <BusinessContact placement="checkout" />
            </details>
          )}
        </aside>
      </div>
    </div>
  );
}
export function Login({ admin = false }: { admin?: boolean }) {
  const [register, set] = useState(false),
    [error, warn] = useState("");
  return (
    <form
      className="narrow"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api({
            action: register ? "signup" : "login",
            admin,
            ...Object.fromEntries(new FormData(e.currentTarget)),
          });
          location.assign(admin ? "/admin" : "/account");
        } catch (err) {
          warn((err as Error).message);
        }
      }}
    >
      <h2>{register ? "Create an account" : "Sign in"}</h2>
      <label>
        Email
        <input type="email" name="email" autoComplete="username" required />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          minLength={10}
          maxLength={70}
          required
          autoComplete={register ? "new-password" : "current-password"}
          placeholder="At least 10 characters"
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="btn full">
        {register ? "Create account" : "Sign in"}
      </button>
      {!admin && (
        <button
          type="button"
          className="under mt-5"
          onClick={() => set(!register)}
        >
          {register ? "Sign in instead" : "Create an account"}
        </button>
      )}
    </form>
  );
}
export function Logout() {
  return (
    <button
      className="under"
      onClick={async () => {
        await api({ action: "logout" });
        location.reload();
      }}
    >
      Sign out
    </button>
  );
}
export function Account({ a, orders }: { a?: Address; orders: Order[] }) {
  const { s, update } = useShop(),
    [saved, set] = useState(false);
  return (
    <div className="checkout">
      <div>
        <p>
          {s.user?.email} · <Logout />
        </p>
        <h2>Order history</h2>
        {orders.map((o) => (
          <a className="accountOrder" href={"/order/" + o.id} key={o.id}>
            {o.id} · {o.created.split(" ")[0]} · {o.status} ·{" "}
            {money(o.snapshot.quote.total, {
              currency: o.snapshot.currency,
              locale: "en-US",
            })}
          </a>
        ))}
        {!orders.length && (
          <p>
            Your future signed-in orders will appear here. Keep guest tracking
            links separately.
          </p>
        )}
        <a className="under" href="/wishlist">
          Saved items
        </a>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          set(
            await update({
              action: "address",
              address: address(new FormData(e.currentTarget)),
            }),
          );
        }}
      >
        <h2>Default address</h2>
        <AddressFields a={a} />
        <button className="btn">Save address</button>
        {saved && <p>Address saved.</p>}
      </form>
    </div>
  );
}
export function Contact() {
  const [ok, set] = useState(false),
    [posting, busy] = useState(false),
    [error, warn] = useState("");
  const { c } = useShop();
  const params = useSearchParams();
  const requestedTopic = topics.find((t) => t === params.get("topic"));
  // Resolve links against the current catalog. Never put arbitrary URL text
  // into a message the shopper might send to customer care.
  const product = c.products.find((p) => p.slug === params.get("product"));
  const variant = product?.variants.find(
    (v) => v.sku === params.get("variant"),
  );
  const color =
    variant?.color ??
    product?.colors.find((v) => slug(v) === params.get("color"));
  const selection = [
    product?.name,
    color &&
    color !== "As shown" &&
    !slug(product?.name ?? "").includes(slug(color))
      ? color
      : "",
    variant ? "size " + variant.size : "",
  ]
    .filter(Boolean)
    .join(", ");
  const message = !product
    ? ""
    : params.get("ask") === "fit"
      ? "Could you help me check the fit and measurements of " + selection + "?"
      : "Could you confirm the price and availability of " + selection + "?";
  return ok ? (
    <div className="contactSuccess" role="status">
      <CheckCircle2 size={36} />
      <h2>Inquiry saved</h2>
      <p>Your message has been saved in our customer care inbox.</p>
      <button className="under" onClick={() => set(false)}>
        Write another message
      </button>
    </div>
  ) : (
    <form
      className="contactForm"
      id="message"
      onSubmit={async (e) => {
        e.preventDefault();
        if (posting) return;
        const data = Object.fromEntries(new FormData(e.currentTarget));
        busy(true);
        warn("");
        try {
          await api({ action: "contact", ...data });
          set(true);
        } catch (err) {
          warn((err as Error).message);
        } finally {
          busy(false);
        }
      }}
    >
      <h2>Leave a message</h2>
      {product ? (
        <p>
          Inquiry about{" "}
          <a className="under" href={link(product, color, variant?.size)}>
            {selection}
          </a>
        </p>
      ) : (
        <p>
          We save your message in our customer care inbox. Please leave out
          payment details.
        </p>
      )}
      <label>
        Email address
        <input
          required
          type="email"
          maxLength={140}
          name="email"
          placeholder="you@example.com"
          autoComplete="email"
        />
      </label>
      <div className="twoInputs">
        <label>
          Topic
          <select
            name="topic"
            defaultValue={
              product ? "Sizing and products" : (requestedTopic ?? topics[0])
            }
          >
            {topics.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Order number <span>(optional)</span>
          <input
            type="text"
            name="orderRef"
            maxLength={70}
            placeholder={orderPrefix + "…"}
          />
        </label>
      </div>
      <label>
        How can we help?
        <textarea
          required
          minLength={6}
          maxLength={2000}
          rows={5}
          name="message"
          defaultValue={message}
          placeholder="Include the item name, size or issue. Leave out payment details and private links."
        />
      </label>
      <small>
        Read how we use your information in our{" "}
        <a className="under" href="/privacy" target="_blank" rel="noreferrer">
          privacy policy
        </a>
        .
      </small>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button className="btn" disabled={posting}>
        {posting ? "Saving…" : "Submit inquiry"} <ArrowRight size={18} />
      </button>
    </form>
  );
}
type RecentOrder = Pick<Order, "id" | "status" | "created">;
export function Tracking({ recent }: { recent: RecentOrder[] }) {
  const [bad, set] = useState(false);
  return (
    <div className="narrow">
      {recent.length > 0 && (
        <section className="recentOrders">
          <h2>Your latest orders</h2>
          {recent.map((o) => (
            <a key={o.id} href={"/order/" + o.id}>
              <span>
                {o.id}
                <small>{o.created.split(" ")[0]}</small>
              </span>
              <b>{o.status}</b>
            </a>
          ))}
        </section>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const url = new URL(
              String(new FormData(e.currentTarget).get("url")),
              location.origin,
            );
            if (
              url.origin === location.origin &&
              /^\/order\/[\w-]+$/.test(url.pathname)
            )
              return location.assign(url.pathname + url.search);
          } catch {}
          set(true);
        }}
      >
        <p>
          Paste the private link from your order confirmation or{" "}
          <a className="under" href="/account">
            sign in
          </a>{" "}
          to see your order history.
        </p>
        <label>
          Tracking link
          <input name="url" autoComplete="off" required />
        </label>
        <button className="btn">View order</button>
        {bad && <p role="alert">Check the link and try again.</p>}
      </form>
    </div>
  );
}
function InvoiceNotice({ order }: { order: Order }) {
  const { invoiceStatus, snapshot, id } = order;
  return (
    <>
      {invoiceStatus === "sent"
        ? "We sent the invoice and bank instructions to "
        : "We will email your invoice and bank instructions to "}
      <strong>{snapshot.email}</strong>. Use <strong>{id}</strong> as your
      transfer reference. Processing starts when we receive payment. If your
      invoice does not arrive, check your spam folder or{" "}
      <a href="/contact" className="under">
        contact us
      </a>
      .
    </>
  );
}
export function Confirmation({
  o,
  token,
  events,
  eligibility,
}: {
  eligibility: { open: boolean; until: string; zone: string } | null;
  o: Order;
  token: string;
  events: string[];
}) {
  const { update } = useShop(),
    [message, set] = useState(""),
    [line, choose] = useState(0),
    [pending, wait] = useState(false),
    { paymentMethod: method, quote: q } = o.snapshot,
    unpaid = o.status === "Awaiting payment",
    paid = !!o.paidAt && !o.refundedAt;
  const total = money(q.total, {
    locale: "en-US",
    currency: o.snapshot.currency,
  });
  async function cancel() {
    if (
      pending ||
      !window.confirm(
        "Only cancel if you have not sent a bank transfer. If you have, contact us first. Cancel your order and release the reserved items?",
      )
    )
      return;
    wait(true);
    try {
      await api({ action: "cancelOrder", id: o.id, key: token });
      location.reload();
    } catch (e) {
      set((e as Error).message);
      wait(false);
    }
  }
  const privatePath = "/order/" + o.id + "?key=" + token;
  return (
    <div className="checkout flowGrid receipt">
      <section>
        <div className={"receiptState " + (unpaid ? "unpaid" : "")}>
          <div className="statusLabel">
            {unpaid ? <Clock3 size={18} /> : <CheckCircle2 size={18} />}
            {o.status}
          </div>
          <h2>
            {!method
              ? "Archived order"
              : unpaid
                ? "Order received"
                : o.status === "Cancelled"
                  ? "Order cancelled"
                  : o.refundedAt
                    ? "Refund recorded"
                    : "Payment received"}
          </h2>
          <b>{o.id}</b>
          {method ? (
            <>
              <p>
                {paymentLabels[method]} ·{" "}
                {unpaid
                  ? total + " due"
                  : o.refundedAt
                    ? total + " refunded"
                    : paid
                      ? total + " paid"
                      : "No balance due"}
              </p>
              {unpaid && (
                <p>
                  {o.invoiceStatus ? (
                    <InvoiceNotice order={o} />
                  ) : (
                    <>
                      Contact us with your order number before paying an earlier
                      order.
                    </>
                  )}
                </p>
              )}
              {o.status === "Cancelled" && (
                <p>
                  Your items have been released. Do not pay any outstanding
                  invoice. If you sent a transfer, please contact us with your
                  order number.
                </p>
              )}
            </>
          ) : (
            <p>This historical test order cannot be paid or shipped.</p>
          )}
          {!!o.tracking && (
            <p>
              Shipment tracking <strong>{o.tracking}</strong>
            </p>
          )}
        </div>
        <div className="receiptTools printHide">
          <p>
            Keep your private link to check this order. Anyone with the link can
            view the details{unpaid ? " and cancel this unpaid order" : ""}.
          </p>
          <div>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    location.origin + privatePath,
                  );
                  set("Private tracking link copied.");
                } catch {
                  set("Copy the private link shown below.");
                }
              }}
            >
              <Copy size={16} />
              Copy tracking link
            </button>
            <button onClick={() => window.print()}>
              <Printer size={16} />
              Print order
            </button>
          </div>
          <div role="status">{message}</div>
          {message.startsWith("Copy the private") && (
            <input
              aria-label="Private tracking link"
              value={location.origin + privatePath}
              readOnly
              onFocus={(e) => e.target.select()}
            />
          )}
        </div>
        <ReceiptAddresses details={o.snapshot} />
        <details className="orderHistory">
          <summary>Order history</summary>
          {events.map((e, i) => (
            <p key={i}>{e}</p>
          ))}
        </details>
        {unpaid && (
          <button
            type="button"
            disabled={pending}
            className="cancelReservation under printHide"
            onClick={cancel}
          >
            {pending ? "Cancelling…" : "Cancel unpaid order"}
          </button>
        )}
        {paid &&
          o.status === "Delivered" &&
          ["service", "review"].map((action) => (
            <details className="printHide" key={action}>
              <summary>
                {action === "review"
                  ? "Review an item"
                  : "Returns, exchanges & defects"}
              </summary>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (
                    await update({
                      action,
                      key: token,
                      id: o.id,
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    })
                  )
                    set("Submitted for review.");
                }}
              >
                {action === "review" ? (
                  <label>
                    Item
                    <select name="product">
                      {q.lines.map((l) => (
                        <option key={l.sku} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <>
                    <p>
                      {eligibility
                        ? (eligibility.open
                            ? "Standard items can be returned through "
                            : "Standard returns closed on ") +
                          eligibility.until +
                          " (" +
                          eligibility.zone +
                          ")."
                        : "Standard returns open after delivery."}{" "}
                      <a href="/returns" className="under">
                        Returns & refunds
                      </a>
                    </p>
                    <label>
                      Item
                      <select
                        name="line"
                        value={line}
                        onChange={(e) => choose(Number(e.target.value))}
                      >
                        {q.lines.map((l, i) => (
                          <option key={i} value={i}>
                            {l.name} / {l.color} / {l.size}
                            {l.custom
                              ? " · " + embroiderySummary(l.custom)
                              : ""}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Request
                      <select name="type" key={line}>
                        {eligibility?.open && !q.lines[line].custom && (
                          <>
                            <option>Return</option>
                            <option>Exchange</option>
                          </>
                        )}
                        <option value="Defect support">
                          Defect support or order error
                        </option>
                      </select>
                    </label>
                    {q.lines[line].custom && (
                      <small>
                        Personalized pieces qualify for defects or order errors
                        only.
                      </small>
                    )}
                  </>
                )}
                <label>
                  Details
                  <textarea
                    required
                    minLength={3}
                    maxLength={1500}
                    name="note"
                  />
                </label>
                <button className="btn">Submit</button>
              </form>
            </details>
          ))}
      </section>
      <aside>
        <div className="flowTitle">
          <h2>Order summary</h2>
        </div>
        <Lines q={q} />
        <Totals q={q} showDelivery={unpaid} />
        <a className="btn full printHide" href="/shop">
          Continue shopping <ArrowRight size={18} />
        </a>
        <a className="checkoutBack printHide" href="/contact">
          Get help with this order
        </a>
      </aside>
    </div>
  );
}
