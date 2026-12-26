import {
  ArrowRight,
  ArrowUpRight,
  Truck,
  RotateCcw,
  Ruler,
  PackageSearch,
  Check,
} from "lucide-react";
import type { ReactNode } from "react";
import { type Catalog, money, originalsPath, timeline } from "../lib/model";
import { BusinessContact } from "./client";
import { helpPath, type InfoKey, pages } from "../lib/policies";
import { Contact } from "./checkout";

function Marker({ children }: { children: ReactNode }) {
  return (
    <div className="eyebrow">
      <i className="stripes" />
      {children}
    </div>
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
function ContactPage() {
  return (
    <div className="messageGrid">
      <div>
        <Marker>Customer care</Marker>
        <h1>Contact us</h1>
        <p className="lead">
          Need help with sizing, embroidery or an order? Choose a topic and
          include your order number if you have one.
        </p>
        <BusinessContact />
        <QuickHelp />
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
          {s.legal && s.legal !== s.brand && (
            <p>
              {s.brand} is operated by {s.legal}.
            </p>
          )}
          {s.shipsFrom && <p>We ship orders from {s.shipsFrom}.</p>}
          <p>
            Start with a favorite <a href="/motorsport/car-jackets">car make</a>
            or browse <a href="/jackets">all jacket styles</a> by cut. You can
            also find <a href="/collections/racing-caps">racing caps</a> and{" "}
            <a href="/collections/pit-crew">pit crew gear</a> to go with it.
          </p>
          <a href="/jackets" className="btn">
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
            <a href={originalsPath}>{s.brand} Originals</a> have their own
            numbers and color schemes. Our campaign and Originals imagery
            includes generated illustrations.
          </p>
          <p>
            The <a href="/motorsport/car-jackets">car jackets</a> and{" "}
            <a href="/motorsport/racing-accessories">racewear</a> feature
            designs and photos from Race Car Jackets, Shaba Speed and
            Paywithvisa. Car and team names describe the designs. These are
            fashion pieces for fans and carry no claim of official endorsement
            or protective performance.
          </p>
          <BusinessContact />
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
      {s.shipsFrom && (
        <p>
          Orders ship from <strong>{s.shipsFrom}</strong>. For returns, use the
          address provided with your <a href="/returns">return instructions</a>.
        </p>
      )}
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

      <h2>Delivery with embroidery</h2>
      <p>
        Embroidery adds {c.rules.days} business days to the whole order, even
        for several pieces. Express shortens transit only. Allow{" "}
        <strong>
          {timeline.standard
            .map((d) => d + timeline.handling + c.rules.days)
            .join("-")}{" "}
          business days
        </strong>{" "}
        for standard delivery or{" "}
        <strong>
          {timeline.express
            .map((d) => d + timeline.handling + c.rules.days)
            .join("-")}{" "}
          business days
        </strong>{" "}
        for express, counted from payment confirmation. The embroidery fee is{" "}
        {m(s.embroidery)} per customized piece.
      </p>
      <h2>Tracking and address changes</h2>
      <p>
        Save the private link on your confirmation page. Use it to{" "}
        <a href="/track">track your order</a> or view your{" "}
        <a href="/account">order history</a> if you signed in. If an address
        needs correcting, <a href="/contact">contact us</a> with the order
        number immediately. We cannot guarantee changes once packing or
        embroidery begins. Your order page shows the carrier tracking number
        once the shipment is recorded.
      </p>
      <h2>Delays, loss or damage</h2>
      <p>
        Check your order status and the carrier's tracking details. If your
        parcel is late or missing,{" "}
        <a href={helpPath("Order or delivery")}>send us your order number</a>.
        If tracking shows delivery, check the delivery address and any safe
        drop-off location first. We will check the shipment with the carrier.
        For an incorrect or damaged item, keep the packaging and take photos so
        you can describe the issue in your{" "}
        <a href="/returns">support request</a>.
      </p>
    </>
  );
}
function Returns({ c }: { c: Catalog }) {
  const { returnDays, mailDays, refundDays, brand } = c.settings;
  return (
    <>
      <div className="summaryStrip">
        <RotateCcw aria-hidden="true" />
        <span>
          <strong>Request a return or exchange</strong>
          You have {returnDays} calendar days after delivery to request a return
          or size exchange on a standard US order. We accept returns by mail.
        </span>
      </div>
      <p>{c.policies.returns}</p>
      <h2>What can I return?</h2>
      <p>
        Regular and sale items qualify for a change of mind or a different fit.
        You may try a jacket on indoors. Keep the tags attached and send it back
        unworn, unwashed and unaltered, with its original packaging and
        accessories. We charge no restocking fee.
      </p>
      <p>
        <strong>Personalized pieces.</strong> Jackets and caps embroidered with
        your chosen text cannot be returned or exchanged for fit, a change of
        mind or a spelling you approved. A jacket with factory embroidery is a
        standard item unless you add custom lettering.
      </p>
      <h2>How to send an item back</h2>
      <ol>
        <li>
          <a href="/track">Open your order</a> with your private confirmation
          link or visit <a href="/account">your account</a>. Select the
          delivered item and choose a return or size exchange. The order page
          shows your deadline.
        </li>
        <li>
          Tell us the quantity, reason and preferred size for an exchange. If
          you cannot open the order, use the{" "}
          <a href={helpPath("Return or exchange")}>return request form</a> with
          your order number and checkout email. You can request help without an
          account.
        </li>
        <li>
          After approval, mail the item to the return address we provide within{" "}
          {mailDays} calendar days. Keep the carrier receipt and tracking
          number.
        </li>
      </ol>
      <h2>Who pays for postage?</h2>
      <p>
        For a change of mind or fit, you buy the return label and pay the
        carrier directly. The cost depends on the parcel and service you choose.
        For an exchange, we confirm stock in the requested size first. If it is
        unavailable, you can choose a refund instead.
      </p>
      <h2>Damaged, incorrect or faulty items</h2>
      <p>
        If we sent a different size, the jacket arrived damaged or our
        embroidery differs from your approved design, choose{" "}
        <strong>Defect support</strong> on the order or{" "}
        <a href={helpPath("Damaged or incorrect item")}>report the issue</a>.
        Keep the item, packaging and photos of the problem for review. This
        includes personalized items, even after the standard return window.{" "}
        {brand} covers return postage for confirmed faults or shipping errors
        and arranges a replacement or refund. Ask for instructions before paying
        for postage.
      </p>
      <h2>When will I receive a refund?</h2>
      <p>
        We inspect the return and issue approved refunds within {refundDays}{" "}
        business days of receipt. If we waive the return, the same period starts
        at approval. We refund bank transfers to the originating account. Your
        bank may take additional time to post the credit.
      </p>
      <p>
        We refund the amount paid after discounts, including the applicable tax.
        A full order return includes the original delivery charge. For a partial
        return we refund the returned items only. Your own return postage for a
        fit or preference change is excluded.
      </p>
      <p>
        An order marked <strong>Awaiting payment</strong> has no recorded
        payment to refund. If you have already transferred the money, contact us
        with your order number before cancelling. See{" "}
        <a href="/payments">order cancellations</a> or{" "}
        <a href={helpPath("Return or exchange")}>ask about a refund</a>.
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
        <h2>How do I pay?</h2>
        <p>
          We accept <a href="/payments">bank transfers</a>. We email your
          invoice and transfer instructions after checkout. Include your order
          number in the transfer reference. Processing and delivery estimates
          start when payment is confirmed.
        </p>
        <h2>Can I change embroidered text?</h2>
        <p>
          Edit the text in <a href="/cart">your bag</a> before checkout. For
          changes after you place an order,{" "}
          <a href={helpPath("Change or cancel an order")}>contact us</a> with
          your order number.
        </p>
        <h2>What if my jacket does not fit?</h2>
        <p>
          Request a return or size exchange within {s.returnDays} calendar days
          after delivery. You pay return postage for fit changes. Custom
          lettering excludes an item from fit returns. Read the{" "}
          <a href="/returns">return and refund policy</a> for exceptions and
          instructions.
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
              Transfer the full amount in USD using your invoice details. Use
              the order number as your reference. Save your private order link
              to track payment and delivery.
            </span>
          </div>
          <p>
            If your invoice is missing, check your spam folder, then{" "}
            <a href="/contact">contact us</a> with your order number. If you
            receive conflicting bank details, call us using the number on this
            site before paying. Never send your banking password or verification
            codes.
          </p>
          <h2>Tax, discounts and delivery</h2>
          <p>
            The order summary shows the price after discounts and the delivery
            charge for your selected service.{" "}
            {s.taxConfigured
              ? "The tax line shows the amount included in your order total."
              : "This checkout currently calculates no sales tax."}{" "}
            See <a href="/shipping">US shipping rates</a> before choosing
            delivery.
          </p>
          <h2>Changing or cancelling an order</h2>
          <p>
            Before checkout, <a href="/cart">edit your bag</a> to update
            quantities or embroidery. Before sending your transfer, you can
            cancel from your <a href="/track">order page</a>. If you have
            already sent payment, please contact us before cancelling. For other
            changes,{" "}
            <a href={helpPath("Change or cancel an order")}>contact us</a> with
            your order number and checkout email. We check whether production or
            packing has started before confirming a change to a paid order. A
            request alone does not cancel an order. If your item has already
            shipped, see <a href="/returns">returns and exchanges</a>.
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
            store database until removed by an administrator. Our team uses ECOM
            to manage orders and prepare invoices. We share your contact and
            address details, selected items, personalization, totals and order
            status with this service. We share your email and invoice
            information with our email provider to send bank transfer
            instructions. We do not ask for your banking login details.
          </p>
          <h2>Delivery and service providers</h2>
          <p>
            Fulfilling a shipment requires sharing the recipient’s name, address
            and delivery details with the carrier. Product photos may load from
            external image hosts. When this happens your browser sends that host
            a request that includes your IP address.
          </p>
          <h2>Your choices</h2>
          <p>
            Use your <a href="/account">account</a> to change a saved address.
            To request access, correction or deletion, select “Privacy request”
            on our <a href={helpPath("Privacy request")}>contact form</a>. We
            may ask you to verify ownership of a record. Never include a
            password, card number or private tracking link.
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
            We accept payment by bank transfer only. After checkout our team
            emails an invoice with payment instructions. Order processing starts
            once we confirm receipt of the transfer.
          </p>
          <p>
            Availability and prices in {s.currency} are rechecked when an order
            is submitted. If a quantity, price or total changes, review your bag
            before retrying. See{" "}
            <a href="/payments">payment and cancellation</a>,{" "}
            <a href="/shipping">shipping</a> and{" "}
            <a href="/returns">returns and refunds</a> for help with your order.
          </p>
          <h2>Delivery and returns</h2>
          <p>
            We ship to all 50 US states and Washington, DC. The delivery clock
            starts after payment confirmation. For standard items, request a
            return or exchange within {s.returnDays} calendar days after
            delivery. We still handle damaged or incorrect custom orders. The{" "}
            <a href="/returns">return policy</a> explains postage, conditions
            and refund timing.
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
            <a href={helpPath("Sizing and products")}>ask for help</a> before
            ordering.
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
            <a href={helpPath("Damaged or incorrect item")}>
              report the problem
            </a>{" "}
            before cleaning or attempting a repair.
          </p>
        </>
      )}
    </>
  );
}
export function Information({ page, c }: { page: InfoKey; c: Catalog }) {
  if (page === "about") return <About c={c} />;
  if (page === "contact") return <ContactPage />;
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
        <BusinessContact placement="policy" />
      </article>
    </div>
  );
}
