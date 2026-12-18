import { uid, run, get } from "../lib/db";
import { hashSync } from "bcryptjs";
const email = process.argv[2]?.toLowerCase();
if (!email?.match(/^[^@\s]+@[^@\s]+\.[^@\s]+$/))
  throw Error("Run npm run admin -- name@example.com");
if (get("select id from customers where email=?", email))
  throw Error(
    "That address already has an account. Use a separate administrator address.",
  );
const password = uid();
run(
  "insert into customers values(?,?,?,'admin')",
  uid(),
  email,
  hashSync(password, 12),
);
console.log(
  "Local administrator created. Save this one-time display securely.\n",
  email,
  password,
);
