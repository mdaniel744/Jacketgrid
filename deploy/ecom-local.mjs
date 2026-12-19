// Runs with JacketGrid's SQLite access and *without* any ECOM credentials.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function exportCatalog(db) {
  const docs=kind=>db.prepare('SELECT data FROM documents WHERE kind=? ORDER BY rowid').all(kind).map(r=>JSON.parse(r.data));
  const domain=JSON.parse(db.prepare("SELECT data FROM documents WHERE kind='config' AND id='store'").get().data).domain;
  if(domain!=='https://jacketgrid.com')throw Error('Wrong storefront');
  const vs=db.prepare('SELECT product,sku,color,size,stock,price priceCents,compare compareAtCents,starts,ends FROM variants ORDER BY rowid').all();
  const products=db.prepare("SELECT id,data FROM products WHERE status='published' ORDER BY rowid").all()
    .map(({id,data})=>({...JSON.parse(data),variants:vs.filter(v=>v.product===id)}));
  return {products,categories:docs('category'),themes:docs('theme')};
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const db=new DatabaseSync('/var/lib/jacketgrid/turn.sqlite',{readOnly:true});
  db.exec('PRAGMA busy_timeout=10000; BEGIN');
  const data=exportCatalog(db);
  db.exec('COMMIT');
  db.close();
  process.stdout.write(JSON.stringify(data));
}
