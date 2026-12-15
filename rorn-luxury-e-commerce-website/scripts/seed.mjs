// Creates one clearly-labelled DEVELOPMENT PLACEHOLDER product (draft, never purchasable)
// and a starter "eBooks" category. Safe to run more than once.
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const root = process.env.STORAGE_DIR || path.join(process.cwd(), "storage");
fs.mkdirSync(path.join(root, "private"), { recursive: true });
const pdf = "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R/Size 4>>\n%%EOF\n";
fs.writeFileSync(path.join(root, "private", "placeholder-sample.pdf"), pdf);

const cat = await pool.query(`insert into categories (name, slug, sort_order) values ('eBooks','ebooks',1) on conflict (slug) do update set name=excluded.name returning id`);
const exists = await pool.query(`select id from products where slug='development-placeholder-ebook'`);
if (exists.rowCount === 0) {
  const p = await pool.query(
    `insert into products (slug,title,short_description,description,category_id,price_cents,status,is_placeholder,file_format,page_count,language,compatibility,benefits,learn,included,audience,file_path,file_name,file_size)
     values ('development-placeholder-ebook','Development Placeholder eBook','A clearly labelled placeholder so you can see how a product page looks. Replace it in the admin dashboard.','This is placeholder content. Open this product in Admin → Products, replace the text, images and file with your real product, untick “development placeholder”, then publish.',$1,1200,'draft',true,'PDF',24,'English','Any PDF reader on phone, tablet or computer',
     '["Placeholder benefit one","Placeholder benefit two"]','["Placeholder learning point"]','["Placeholder PDF file"]','["Placeholder audience"]','placeholder-sample.pdf','placeholder-sample.pdf',$2) returning id`,
    [cat.rows[0].id, pdf.length],
  );
  const id = p.rows[0].id;
  const imgs = [["cover", "/placeholder/cover.svg", "Placeholder cover"], ["preview", "/placeholder/page-1.svg", "Placeholder sample page 1"], ["preview", "/placeholder/page-2.svg", "Placeholder sample page 2"], ["preview", "/placeholder/page-3.svg", "Placeholder sample page 3"]];
  for (const [i, [kind, url, alt]] of imgs.entries()) {
    await pool.query(`insert into product_images (product_id, kind, url, alt, sort_order) values ($1,$2,$3,$4,$5)`, [id, kind, url, alt, i]);
  }
  console.log("Seeded placeholder product (draft).");
} else console.log("Placeholder already present.");
await pool.end();
