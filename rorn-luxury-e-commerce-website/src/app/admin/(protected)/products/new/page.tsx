import { asc } from "drizzle-orm";
import { db } from "@/db";
import { categories } from "@/db/schema";
import { ProductForm } from "../product-form";

export const metadata = { title: "Add product" };

export default async function NewProduct() {
  const cats = await db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.name));
  return (
    <div>
      <h1 className="serif mb-10 text-5xl">Add product</h1>
      <ProductForm
        categories={cats}
        initial={{
          title: "", slug: "", shortDescription: "", description: "", categoryId: null, tags: [], price: "", status: "draft",
          featured: false, isPlaceholder: false, fileFormat: "PDF", pageCount: "", language: "English", compatibility: "",
          benefits: [], learn: [], included: [], audience: [], faq: [], cover: null, gallery: [], previews: [], file: null,
        }}
      />
    </div>
  );
}
