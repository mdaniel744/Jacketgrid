import {
  ArrowRight,
  ArrowUpRight,
  Clock3,
  Mail,
  MapPin,
  Phone,
  Truck,
  RotateCcw,
  Ruler,
  PackageSearch,
  Check,
} from "lucide-react";
import type { ReactNode } from "react";
import { type Catalog, type Settings, money, timeline } from "../lib/model";
import { confirmed, type InfoKey, pages } from "../lib/policies";
import { Contact } from "./checkout";

function Marker({ children }: { children: ReactNode }) {
  return (
    <div className="eyebrow">
      <i className="stripes" />
      {children}
    </div>
  );
}
function Profile({ s }: { s: Settings }) {
  if (!confirmed(s)) return null;
  return (
    <section className="businessBlock">
      <h2>Business details</h2>
      <address>
        <div>
          <MapPin />
          <span>
            <strong>{s.legal}</strong>
            {s.address}
          </span>
        </div>
        <div>
          <Mail />
          <a className="under" href={"mailto:" + s.contact}>
            {s.contact}
          </a>
        </div>
        <div>
          <Phone />
          <a className="under" href={"tel:" + s.phone.replace(/[^+0-9]/g, "")}>
            {s.phone}
          </a>
        </div>
        <div>
          <Clock3 />
          {s.supportHours}
        </div>
      </address>
    </section>
  );
}
function QuickHelp() {
  return (
    <nav className="fastHelp" aria-label="Order help">
      <a href="/track">
        <PackageSearch />
        Track an order
        <ArrowUpRight />
      </a>
      <a href="/shipping">
        <Truck />
        Shipping & delivery
        <ArrowUpRight />
      </a>
      <a href="/returns">
        <RotateCcw />
        Returns & refunds
        <ArrowUpRight />
      </a>
      <a href="/sizing">
        <Ruler />
        Size guide
        <ArrowUpRight />
      </a>
    </nav>
  );
}
function ContactPage({ s }: { s: Settings }) {
  return (
    <div className="messageGrid">
      <div>
        <Marker>Customer care</Marker>
        <h1>Contact us</h1>
        <p className="lead">
          Need help with sizing, embroidery or an order? Choose a topic and
          include your order number if you have one.
        </p>
        <QuickHelp />
        <Profile s={s} />
      </div>
      <div className="messagePanel">
        <Contact />
      </div>
    </div>
  );
}
function About({ c }: { c: Catalog }) {
  const s = c.settings;
  return (
    <article className="aboutStory">
      <div className="storyTop">
        <div>
          <Marker>About {s.brand}</Marker>
          <h1>About us</h1>
          <p className="lead">{c.policies.about}</p>
          <p>
            Choose a jacket by car make or racing series, compare front and back
            views and check the fit. You can also browse{" "}
            <a href="/collections/racing-caps">racing caps</a> and{" "}
            <a href="/collections/pit-crew">pit crew gear</a> to go with it.
          </p>
          <a href="/motorsport/car-jackets" className="btn">
            Explore jackets <ArrowRight size={18} />
          </a>
        </div>
        <img
          src="/phone.webp"
          title="No. 27 Hooded Varsity Jacket · Black · Fit"
          alt="Black numbered varsity jacket at the track in the evening light"
          fetchPriority="high"
        />
      </div>
      <div className="storyMore">
        <div>
          <h2>Choosing your jacket</h2>
          <p>
            A varsity layer over a hoodie needs more room than a track jacket
            over a tee. Compare your own jacket with the measurements on each
            product page. Check the front and back views for patch placement,
            then select the color and size you want.
          </p>
          <p>
            On <a href="/personalize">eligible styles</a>, you can choose thread
            color, lettering, text size and placement. Check your spelling
            before checkout, including any spaces, initials and punctuation.
          </p>
        </div>
        <div>
          <h2>Behind the collection</h2>
          <p>
            The six fictional teams in{" "}
            <a href="/collections/turn-27-originals">Turn 27 Originals</a> have
            their own numbers and color schemes. Our campaign and Originals
            imagery includes generated illustrations.
          </p>
          <p>
            The <a href="/motorsport/car-jackets">car jackets</a> and{" "}
            <a href="/motorsport/racing-accessories">racewear</a> feature
            independent designs and photos from Race Car Jackets. Car and team
            names describe the designs. These are fashion pieces for fans and
            carry no claim of official endorsement or protective performance.
          </p>
          <Profile s={s} />
          <a className="under" href="/contact">
            Contact us
          </a>
        </div>
      </div>
    </article>
  );
}
function Shipping({ c }: { c: Catalog }) {
  const s = c.settings,
    m = (n: number) => money(n, s);
  return (
    <>
      <div className="summaryStrip">
        <Truck />
        <span>
          <strong>Free standard shipping from {m(s.threshold)}</strong>Applies
          to US merchandise after discounts, before embroidery and tax.
        </span>
      </div>
      <p>{c.policies.shipping}</p>
      <h2>US shipping rates</h2>
      <p>
        We cover all 50 states and Washington, DC. International orders, US
        territories and military addresses outside those states are unavailable
        at checkout.
      </p>
      <table className="rates">
        <caption>
          Estimated business days for standard items, including handling
        </caption>
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col">Per order</th>
            <th scope="col">Delivery estimate</th>
          </tr>
        </thead>
        <tbody>
          {(["standard", "express"] as const).map((method) => (
            <tr key={method}>
              <th scope="row">
                {method === "express" ? "Express" : "Standard"}
              </th>
              <td>
                {m(s[method])}
                {method === "standard" && (
                  <small>Free at {m(s.threshold)}+</small>
                )}
              </td>
              <td>
                {timeline[method].map((d) => d + timeline.handling).join("–")}{" "}
                business days
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2>When will my order ship?</h2>
      <p>
        Allow {timeline.handling} business days for handling, starting on the
        next weekday after payment is confirmed. We count Monday through Friday
        in the store’s time zone ({s.zone}). Transit takes another{" "}
        {timeline.standard.join("–")} business days for standard or{" "}
        {timeline.express.join("–")} for express. Dates are estimates. Holidays,
        weather or carrier delays may affect delivery.
      </p>
      <p>
        <strong>Adding embroidery?</strong> Allow {c.rules.days} extra business
        days for the entire order, even if you personalize more than one piece.
        Express shortens transit only. Checkout shows the revised arrival range
        and one shipping fee for your bag.
      </p>
      <h2>Tracking and address changes</h2>
      <p>
        Save the private link on your confirmation page. Use it to{" "}
        <a href="/track">track your order</a> or view your{" "}
        <a href="/account">order history</a> if you signed in. If an address
        needs correcting, <a href="/contact">contact us</a> with the order
        number immediately. We cannot guarantee changes once packing or
        embroidery begins.
      </p>
      <h2>Delays, loss or damage</h2>
      <p>
        Check your order status and the carrier's tracking details. If your
        parcel is late or missing,{" "}
        <a href="/contact">send us your order number</a>. For an incorrect or
        damaged item, keep the packaging and take photos so you can describe the
        issue in your <a href="/returns">support request</a>.
      </p>
    </>
  );
}
function Returns({ c }: { c: Catalog }) {
  return (
    <>
      <div className="summaryStrip">
        <RotateCcw />
        <span>
          <strong>Request a return or exchange</strong>
          Use the private link saved at checkout or open your{" "}
          <a href="/account">order history</a> if you signed in.
        </span>
      </div>
      <p>{c.policies.returns}</p>
      <h2>How to start a request</h2>
      <ol>
        <li>
          <a href="/track">Open your order</a> and select the item you need help
          with. After delivery, the order page shows the deadline for standard
          requests.
        </li>
        <li>
          Choose the request type and describe the issue. Include the quantity
          and, for an exchange, the size you would like.
        </li>
        <li>
          Keep your order number handy. If you have lost your order link, use
          the <a href="/contact">contact form</a> with the email address from
          checkout.
        </li>
      </ol>
      <h2>Damage, incorrect items and embroidery</h2>
      <p>
        Use defect support for a damaged item, the wrong size in your shipment
        or an error in your embroidery. This option is also available on
        personalized pieces, which have no standard return or exchange option.
      </p>
      <h2>Payment and refunds</h2>
      <p>
        An order marked <strong>Awaiting payment</strong> has no recorded
        payment to refund. For a change or cancellation, see{" "}
        <a href="/payments">payment and cancellation</a>. For a refund question,{" "}
        <a href="/contact">contact us</a> with your order number. Leave out card
        numbers, bank credentials and wallet details.
      </p>
    </>
  );
}
function OtherPolicies({ c, page }: { c: Catalog; page: InfoKey }) {
  const s = c.settings;
  if (page === "faq")
    return (
      <>
        <h2>Orders and accounts</h2>
        <p>{c.policies.faq}</p>
        <h2>Which size should I choose?</h2>
        <p>
          Use the measurement chart on the item page and our{" "}
          <a href="/sizing">size guide</a>. If you plan to wear a hoodie
          underneath, compare with a jacket you wear over that layer.
        </p>
        <h2>Why did my shipping estimate change?</h2>
        <p>
          Embroidery adds {c.rules.days} business days. Discounts can also bring
          merchandise below the {money(s.threshold, s)} free standard shipping
          threshold. See <a href="/shipping">shipping rates</a>.
        </p>
        <h2>When am I charged?</h2>
        <p>
          Checkout records your <a href="/payments">preferred payment method</a>
          . Online payments are currently unavailable. Your order remains unpaid
          until payment is confirmed.
        </p>
        <h2>Can I change embroidered text?</h2>
        <p>
          Edit the text in <a href="/cart">your bag</a> before checkout. For
          changes after you place an order, <a href="/contact">contact us</a>
          with your order number.
        </p>
        <h2>Where is my order?</h2>
        <p>
          Use your confirmation link on the <a href="/track">tracking page</a>.
          If you lost the link, <a href="/contact">ask customer care</a> for
          help.
        </p>
      </>
    );
  return (
    <>
      <p>{c.policies[page]}</p>
      {page === "payments" && (
        <>
          <h2>Prices and payment</h2>
          <p>
            All checkout totals are shown in {s.currency}. The order summary
            separates merchandise, discounts, embroidery and shipping.
            Embroidery costs {money(s.embroidery, s)} per personalized item.
            Review the total and both addresses before submitting.
          </p>
          <div className="summaryStrip">
            <PackageSearch />
            <span>
              <strong>Awaiting payment</strong>
              Payment collection is currently unavailable. Save the private
              order link to check your balance and status. Your order will only
              move into processing after payment is confirmed.
            </span>
          </div>
          <p>
            Do not send funds while payment instructions are unavailable. Never
            share card numbers, bank credentials or wallet recovery phrases
            through the contact form.
          </p>
          <h2>Changing or cancelling an order</h2>
          <p>
            Before checkout, <a href="/cart">edit your bag</a> to update
            quantities or embroidery. While awaiting payment, you can cancel
            from your <a href="/track">order page</a>. For other changes,{" "}
            <a href="/contact">contact us</a> with your order number and
            checkout email. If your item has already shipped, see{" "}
            <a href="/returns">returns and exchanges</a>.
          </p>
        </>
      )}
      {page === "privacy" && (
        <>
          <h2>Information we use</h2>
          <p>
            Your bag, saved products, recently viewed items and session help you
            resume shopping. Accounts use an email and a password hash. Orders
            include contact and address details, selected products, embroidery
            and totals. Customer care records inquiries, order issues and
            reviews. We also log store activity such as searches, bag changes
            and purchases for troubleshooting.
          </p>
          <h2>Cookies and storage</h2>
          <p>
            The essential turn_store cookie identifies your browser session for
            up to 30 days. Removing it can disconnect your guest bag and saved
            items. Keep a copy of your private order link. Clearing cookies does
            not delete server records.
          </p>
          <h2>Access, retention and sharing</h2>
          <p>
            Store administrators can review order, contact and service records.
            Approved review text is public on product pages. Orders stay in the
            store database until removed by an administrator. Checkout records
            your preferred payment method without collecting account numbers,
            card details or wallet credentials.
          </p>
          <h2>Your choices</h2>
          <p>
            Use your <a href="/account">account</a> to change a saved address.
            To request access, correction or deletion, select “Privacy request”
            on our <a href="/contact">contact form</a>. We may ask you to verify
            ownership of a record. Never include a password, card number or
            private tracking link.
          </p>
        </>
      )}
      {page === "terms" && (
        <>
          <h2>Product use and personalization</h2>
          <p>
            These designs are fashion apparel. They provide no certified racing
            or motorcycle protection. Check measurements, materials, selected
            size, color, spelling and placement before checkout. Use only
            personalization text you have permission to use.
          </p>
          <h2>Orders and pricing</h2>
          <p>
            Availability and prices in {s.currency} are rechecked when an order
            is submitted. If a quantity, price or total changes, review your bag
            before retrying. See{" "}
            <a href="/payments">payment and cancellation</a>,{" "}
            <a href="/shipping">shipping</a> and{" "}
            <a href="/returns">returns and refunds</a> for help with your order.
          </p>
          <h2>Reviews and support</h2>
          <p>
            Submit feedback about your own order. Leave out personal data and
            abusive content. Reviews are moderated before display. Read our{" "}
            <a href="/privacy">privacy policy</a> or{" "}
            <a href="/contact">contact us</a> for help.
          </p>
        </>
      )}
      {page === "sizing" && (
        <>
          <h2>Compare like with like</h2>
          <p>
            Chest circumference is a body measurement. Garment width is measured
            flat across the front. Keep inches and centimeters consistent, and
            compare a jacket that fits over the layers you plan to wear.
          </p>
          <h2>Before embroidery</h2>
          <p>
            Check the chart for your exact style. Personalized pieces are
            excluded from standard fit returns. If you are between sizes,{" "}
            <a href="/contact">ask for help</a> before ordering.
          </p>
        </>
      )}
      {page === "care" && (
        <>
          <h2>Look after the details</h2>
          <p>
            Follow the garment label first. Close zippers before washing
            machine-washable pieces, and protect patches from abrasive surfaces.
            Take leather pieces to a specialist if the label requires it.
          </p>
          <h2>When an item arrives damaged</h2>
          <p>
            Keep it in its delivered condition and{" "}
            <a href="/contact">report the problem</a> before cleaning or
            attempting a repair.
          </p>
        </>
      )}
    </>
  );
}
export function Information({ page, c }: { page: InfoKey; c: Catalog }) {
  if (page === "about") return <About c={c} />;
  if (page === "contact") return <ContactPage s={c.settings} />;
  return (
    <div className="policyLayout">
      <aside>
        <nav className="policyNav" aria-label="Customer care">
          <Marker>Customer care</Marker>
          {(
            [
              "shipping",
              "returns",
              "payments",
              "sizing",
              "care",
              "faq",
              "privacy",
              "terms",
              "about",
              "contact",
            ] as const
          ).map((x) => (
            <a
              href={"/" + x}
              key={x}
              aria-current={x === page ? "page" : undefined}
            >
              {pages[x]}
              <ArrowRight size={16} />
            </a>
          ))}
        </nav>
      </aside>
      <article className="policyText">
        <h1>{pages[page]}</h1>
        {page === "shipping" ? (
          <Shipping c={c} />
        ) : page === "returns" ? (
          <Returns c={c} />
        ) : (
          <OtherPolicies c={c} page={page} />
        )}
        <div className="policyEnd">
          <Check />
          <strong>Need help with an order?</strong>
          <a href="/contact">
            Contact us <ArrowRight size={15} />
          </a>
        </div>
      </article>
    </div>
  );
}
