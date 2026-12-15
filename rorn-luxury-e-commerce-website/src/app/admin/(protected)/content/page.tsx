import { getSettings } from "@/lib/settings";
import { ContentForm } from "./content-form";

export const metadata = { title: "Site content" };

export default async function AdminContent() {
  const s = await getSettings();
  return (
    <div>
      <h1 className="serif mb-8 text-5xl">Site content</h1>
      <ContentForm s={s} />
    </div>
  );
}
