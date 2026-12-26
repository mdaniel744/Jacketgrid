import { topics } from "../../../lib/policies";
import { NextRequest, NextResponse } from "next/server";
import { session, rotate, login } from "../../../lib/auth";
import {
  catalog,
  tx,
  doc,
  put,
  uid,
  orderById,
  log,
  get,
} from "../../../lib/db";
import {
  checkout,
  mutate,
  shopper,
  addressSchema,
  authorized,
  service,
  signOrder,
  changeOrder,
} from "../../../lib/commerce";
import { manage } from "../../../lib/admin";
import { z } from "zod";
import fs from "node:fs";
import { directory } from "../../../lib/db";
import sharp from "sharp";
const send = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: NextRequest) {
  try {
    if (
      !req.headers.get("origin") ||
      new URL(req.headers.get("origin")!).host !== req.headers.get("host") ||
      req.headers.get("x-turn") !== "1"
    )
      return send({ error: "Invalid origin" }, 403);
    if (req.headers.get("content-type")?.startsWith("multipart/")) {
      const s = await session();
      if (s.user?.role !== "admin")
        return send({ error: "Access denied" }, 403);
      if (Number(req.headers.get("content-length")) > 6000000)
        throw Error("6 MB maximum.");
      const f = (await req.formData()).get("file");
      if (
        !(f instanceof File) ||
        f.size > 6000000 ||
        !["image/png", "image/webp", "image/jpeg"].includes(f.type)
      )
        throw Error("Upload JPG, PNG or WebP up to 6 MB.");
      const pic = sharp(Buffer.from(await f.arrayBuffer()), {
          limitInputPixels: 24000000,
        }),
        meta = await pic.metadata();
      if (
        !["jpeg", "webp", "png"].includes(meta.format) ||
        (meta.pages && meta.pages > 1)
      )
        throw Error("Unsupported image");
      if (
        Math.min(meta.width, meta.height) < 500 ||
        Math.min(meta.width, meta.height) * Math.min(1, 1800 / meta.width) < 500
      )
        throw Error(
          "Choose a photo that remains at least 500 by 500 pixels after resizing. Use a less panoramic crop if needed.",
        );
      const name = uid() + ".webp";
      await pic
        .rotate()
        .resize({ width: 1800, withoutEnlargement: true })
        .webp({ quality: 90 })
        .toFile(directory + "/" + name);
      log("upload", s.owner, name);
      return send({ src: "/media/" + name });
    }
    if (Number(req.headers.get("content-length")) > 500000)
      throw Error("Form too large.");
    const b = await req.json(),
      action = z.string().max(30).parse(b.action);
    if (action === "event") {
      log(
        z
          .enum(["search", "filter", "product", "guide", "checkout-start"])
          .parse(b.type),
        "local",
        "visit",
      );
      return send({ ok: true });
    }
    let s = await session(true);
    if (action === "admin") {
      if (s.user?.role !== "admin")
        return send({ error: "Admin sign-in required" }, 403);
      tx(() => manage(s.owner, b));
      return send({ ok: true });
    }
    if (action === "checkout") {
      const input = { ...b };
      delete input.action;
      const id = checkout(s, input);
      return send({ url: "/order/" + id + "?key=" + signOrder(id) });
    }
    if (["signup", "login"].includes(action)) {
      const n = get<{ n: number }>(
        "SELECT count(*) n FROM ledger WHERE actor=? and type='login' AND created>datetime('now','-1 minute')",
        s.owner,
      );
      if (n && n.n > 8)
        throw Error("Please wait a minute before signing in again.");
      log("login", s.owner, "attempt");
      s = await login(b, s);
    } else if (action === "logout") s = await rotate(null, s);
    else if (action === "address") {
      if (!s.user) throw Error("Sign in first.");
      put("address", s.owner, addressSchema.parse(b.address));
    } else if (action === "contact") {
      const id = uid();
      put("inquiry", id, {
        id,
        email: z.email().max(140).parse(b.email),
        topic: z.enum(topics).default("Other").parse(b.topic),
        orderRef: z.string().trim().max(70).optional().parse(b.orderRef),
        message: z.string().trim().min(6).max(2000).parse(b.message),
        status: "Open",
      });
    } else if (action === "cancelOrder") {
      const id = z.string().max(80).parse(b.id);
      const allowed = tx(() => {
        const order = orderById(id);
        if (
          !order ||
          !authorized(
            order,
            s,
            z
              .string()
              .max(100)
              .parse(b.key || ""),
          )
        )
          return false;
        if (order.status !== "Awaiting payment")
          throw Error(
            "Only unpaid orders can be cancelled here. Refresh to see the latest status.",
          );
        changeOrder(id, "Cancelled", s.owner);
        return true;
      });
      return allowed
        ? send({ ok: true })
        : send({ error: "Order unavailable" }, 403);
    } else if (action === "service" || action === "review") {
      const order = orderById(z.string().max(80).parse(b.id));
      if (!order || !authorized(order, s, z.string().parse(b.key || "")))
        return send({ error: "Order unavailable" }, 403);
      const note = z.string().trim().min(3).max(1500).parse(b.note);
      if (action === "service")
        service(
          order,
          z.enum(["Return", "Exchange", "Defect support"]).parse(b.type),
          note,
          z.coerce.number().int().nonnegative().default(0).parse(b.line),
        );
      else {
        if (
          !order.paidAt ||
          order.status !== "Delivered" ||
          !order.snapshot.quote.lines.some((i) => i.id === b.product)
        )
          throw Error("Select a delivered item.");
        const id = order.id + "-" + b.product;
        put("review", id, {
          id,
          order: order.id,
          product: b.product,
          author: "Customer",
          body: note,
          approved: false,
        });
      }
    } else if (!["init", "quote"].includes(action))
      tx(() => mutate(s, catalog(), action, b));
    return send(shopper(s, catalog(), b.express === true));
  } catch (e) {
    return send(
      {
        error:
          e instanceof z.ZodError
            ? "Check " +
              e.issues[0].path.join(" / ") +
              ". " +
              e.issues[0].message
            : e instanceof Error && !/SQL|constraint|file:|\\/.test(e.message)
              ? e.message
              : "Could not save. Check duplicate SKUs and required fields.",
      },
      400,
    );
  }
}
