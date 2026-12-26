"use client";
import { useRef, useState } from "react";
import type { Order } from "../lib/model";
import { invoiceNumber, renderInvoice } from "../lib/invoice";

export function ManualInvoice({
  order,
  busy,
  markSent,
}: {
  order: Order;
  busy: boolean;
  markSent: () => void;
}) {
  const [beneficiary, setBeneficiary] = useState("");
  const [instructions, setInstructions] = useState("");
  const [message, setMessage] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);
  const { invoiceSeller, invoiceStatus, id, snapshot } = order;
  if (!invoiceSeller || !invoiceStatus)
    return (
      <p>
        Earlier order. Check previous correspondence before contacting the
        customer.
      </p>
    );
  if (invoiceStatus === "sent")
    return (
      <p>
        Invoice {invoiceNumber(id)} marked emailed on {order.invoiceSentAt} UTC.
      </p>
    );
  if (invoiceStatus !== "pending" || order.status !== "Awaiting payment")
    return null;

  const prepare = () => {
    if (!beneficiary.trim() || !instructions.trim()) return null;
    try {
      return renderInvoice(order, invoiceSeller, {
        beneficiary: beneficiary.trim(),
        instructions: instructions.trim(),
      });
    } catch {
      return null;
    }
  };
  const invoice = prepare();
  return (
    <div className="invoiceInfo">
      <h3>Invoice {invoiceNumber(id)}</h3>
      <p>
        Send the invoice to <strong>{snapshot.email}</strong> from the store
        mailbox. Use {id} as the transfer reference.
      </p>
      <details
        onToggle={(e) => {
          if (!e.currentTarget.open) {
            setBeneficiary("");
            setInstructions("");
            setMessage("");
          }
        }}
      >
        <summary>Prepare bank transfer invoice</summary>
        <p>
          Enter the approved USD receiving details. They stay in this tab until
          you close this section. Verify them before sending.
        </p>
        <label>
          Beneficiary
          <input
            type="text"
            autoComplete="off"
            maxLength={160}
            value={beneficiary}
            onChange={(e) => {
              setBeneficiary(e.target.value);
              setMessage("");
            }}
          />
        </label>
        <label>
          Bank transfer instructions
          <textarea
            rows={5}
            autoComplete="off"
            spellCheck={false}
            maxLength={1800}
            value={instructions}
            onChange={(e) => {
              setInstructions(e.target.value);
              setMessage("");
            }}
          />
        </label>
        {invoice ? (
          <>
            <p>
              <strong>Subject</strong> {invoice.subject}
            </p>
            <iframe
              ref={frame}
              title="Invoice preview"
              srcDoc={
                "<!doctype html><html><head><meta charset='utf-8'><title>" +
                invoiceNumber(id) +
                "</title></head><body>" +
                invoice.html +
                "</body></html>"
              }
            />
            <div className="invoiceTools">
              <button
                type="button"
                className="under"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(invoice.text);
                    setMessage(
                      "Invoice copied. Paste it into the email and review it before sending.",
                    );
                  } catch {
                    setMessage("Select and copy the plain text below.");
                  }
                }}
              >
                Copy invoice text
              </button>
              <button
                type="button"
                className="under"
                onClick={() => frame.current?.contentWindow?.print()}
              >
                Print or save PDF
              </button>
              <a
                className="under"
                href={
                  "mailto:" +
                  snapshot.email +
                  "?subject=" +
                  encodeURIComponent(invoice.subject)
                }
              >
                Open email draft
              </a>
            </div>
            <p role="status">{message}</p>
            <small>
              The draft opens with the recipient and subject only. Paste the
              invoice or attach the PDF yourself.
            </small>
            <details>
              <summary>Plain text</summary>
              <textarea
                aria-label="Invoice text"
                readOnly
                rows={12}
                value={invoice.text}
              />
            </details>
          </>
        ) : beneficiary.trim() && instructions.trim() ? (
          <p role="alert">
            Check the saved order and totals before preparing this invoice.
          </p>
        ) : null}
      </details>
      <button
        type="button"
        className="under"
        disabled={busy}
        onClick={markSent}
      >
        Mark invoice emailed
      </button>
    </div>
  );
}
