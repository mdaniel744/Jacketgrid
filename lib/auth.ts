import { cookies } from "next/headers";
import { get, run, uid, secret, tx, catalog } from "./db";
import { type Session, type Customer } from "./model";
import { merge } from "./commerce";
import { defaults, seal } from "iron-webcrypto";
import { hashSync, compareSync } from "bcryptjs";
import { createHash } from "node:crypto";
import { z } from "zod";
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const lifetime = 60 * 60 * 24 * 30;
const cookieOptions = {
  httpOnly: true,
  secure: process.env.SECURE_COOKIES === "true",
  sameSite: "lax" as const,
  path: "/",
  maxAge: lifetime,
};
export async function session(create = false): Promise<Session> {
  const jar = await cookies(),
    raw = jar.get("turn_store")?.value || jar.get("turn_session")?.value;
  if (raw) {
    const token = digest(raw),
      row = get<{ customer: string | null }>(
        "select customer from sessions where token=? and expires>?",
        token,
        Date.now(),
      );
    if (row && (!row.customer || jar.has("turn_store"))) {
      // Carry over existing local guest bags without adopting an older staff login.
      if (create && !jar.has("turn_store"))
        jar.set("turn_store", raw, cookieOptions);
      const user = row.customer
        ? get<Customer>(
            "select id,email,role from customers where id=?",
            row.customer,
          ) || null
        : null;
      return { token, user, owner: user?.id || token };
    }
  }
  if (create) return rotate(null);
  return { owner: "", token: "", user: null };
}
export async function rotate(user: Customer | null, prev?: Session) {
  const raw = await seal(
    crypto as unknown as Parameters<typeof seal>[0],
    { id: uid() },
    secret(),
    { ...defaults, ttl: lifetime * 1000 },
  );
  const token = digest(raw);
  tx(() => {
    if (prev) {
      run("delete from sessions where token=?", prev.token);
      if (user && !prev.user && prev.owner)
        merge(prev.owner, user.id, catalog());
    }
    run(
      "insert into sessions values(?,?,?)",
      token,
      user?.id || null,
      Date.now() + lifetime * 1000,
    );
  });
  const jar = await cookies();
  jar.set("turn_store", raw, cookieOptions);
  return { token, user, owner: user?.id || token };
}
export async function login(b: Record<string, unknown>, s: Session) {
  const email = z.email().max(150).parse(b.email).toLowerCase(),
    pass = z.string().min(10).max(70).parse(b.password);
  if (Buffer.byteLength(pass) > 72) throw Error("Use a shorter password.");
  const old = get<Customer & { hash: string }>(
    "select * from customers where email=?",
    email,
  );
  let user: Customer;
  if (b.action === "signup") {
    if (old) throw Error("An account already exists. Sign in instead.");
    user = { id: uid(), email, role: "customer" };
    run(
      "insert into customers values(?,?,?,?)",
      user.id,
      email,
      hashSync(pass, 12),
      user.role,
    );
  } else {
    if (
      !old ||
      !compareSync(pass, old.hash) ||
      (b.admin && old.role !== "admin")
    )
      throw Error("Check your email and password.");
    user = { id: old.id, email: old.email, role: old.role };
  }
  return rotate(user, s);
}
