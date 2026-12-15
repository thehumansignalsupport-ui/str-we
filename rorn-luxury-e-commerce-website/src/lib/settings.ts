import { cache } from "react";
import { db } from "@/db";
import { siteSettings, type FaqItem } from "@/db/schema";

export type Settings = {
  currency: string;
  brandDescription: string;
  heroHeadline: string;
  heroText: string;
  heroCta: string;
  aboutHeading: string;
  aboutBody: string;
  aboutPhilosophy: string;
  aboutQuality: string;
  designPrinciples: { title: string; text: string }[];
  faq: FaqItem[];
  contactEmail: string;
  contactNote: string;
  social: { label: string; url: string }[];
  policies: { privacy: string; terms: string; refund: string; licence: string };
};

export const DEFAULTS: Settings = {
  currency: (process.env.SITE_CURRENCY || "GBP").toUpperCase(),
  brandDescription:
    "Thoughtfully designed digital resources, created to make learning and everyday tasks simpler.",
  heroHeadline: "Knowledge, beautifully simplified.",
  heroText: "Thoughtfully designed digital resources for curious minds.",
  heroCta: "Explore the Collection",
  aboutHeading: "Behind Rorn",
  aboutBody:
    "Rorn is a collection of thoughtfully designed digital resources created to make learning and everyday tasks simpler.\n\nWe believe useful information should be clear, accessible and enjoyable to explore. Every product is designed with simplicity, purpose and attention to detail.\n\nToday, Rorn offers eBooks and educational guides. Over time the collection will grow to include other downloadable resources, such as templates, planners and workbooks.",
  aboutPhilosophy:
    "Good information deserves good design. We would rather offer a few resources that are clear, considered and genuinely useful than a large catalogue that is not.",
  aboutQuality:
    "Every product is reviewed before it is published. Descriptions state exactly what is included, and selected sample pages are available to preview before you buy, so you can judge the quality for yourself.",
  designPrinciples: [
    { title: "Clarity first", text: "Generous spacing and clear hierarchy so information is easy to take in." },
    { title: "Purpose in every page", text: "If a page element does not help you understand or use the content, it is not there." },
    { title: "Honest presentation", text: "Real sample pages, plain descriptions and a price that is the price." },
  ],
  faq: [
    {
      q: "What am I purchasing?",
      a: "You are buying a downloadable digital product, such as an eBook or an educational guide. No physical item is shipped. Each product page lists the file format, number of pages, language and what is included.",
    },
    {
      q: "How will I receive my digital product?",
      a: "Once your payment has been confirmed, your order page shows a download button straight away, and a confirmation email with a link back to your order is sent to the address you entered at checkout (when email delivery is configured).",
    },
    {
      q: "Do I need to create an account?",
      a: "No. You can check out as a guest using only your email address. To retrieve a previous purchase, use 'My purchases' and enter the email you used at checkout.",
    },
    {
      q: "Can I access my purchase on my phone?",
      a: "Yes. Your order page works on phones, tablets and computers. To open the file you will need an app that can read its format (for example a PDF reader), which is listed on each product page.",
    },
    {
      q: "Which payment methods are accepted?",
      a: "Payment is handled by Stripe's secure hosted checkout. The methods available to you, such as major credit and debit cards and, in some regions, digital wallets, are shown at checkout. Rorn never sees or stores your card details.",
    },
    {
      q: "What should I do if my download fails?",
      a: "Download links expire after a short time for security, but you can always generate a fresh one: open 'My purchases', enter your email and we will send you a link to your orders. If it still fails, contact us with your order number.",
    },
    {
      q: "What is your refund policy?",
      a: "Please read our Refund Policy for the full details. In short, because digital files cannot be returned, requests are reviewed individually. If something is wrong with your purchase, contact us with your order number.",
    },
    {
      q: "How can I contact Rorn?",
      a: "Use the form on our Contact page, choosing the category that best fits your question and including your order number if you have one.",
    },
  ],
  contactEmail: "",
  contactNote: "Please use the form and include your order number if your question is about a purchase.",
  social: [],
  policies: {
    privacy:
      "## What we collect\nWhen you buy, we collect your email address so we can deliver your purchase and send your receipt. When you use the contact form, we collect the name, email and message you send us.\n\n## Payments\nPayments are handled by Stripe. Rorn never sees or stores your full card details.\n\n## How we use your information\nWe use your information only to process orders, deliver downloads, provide support and meet legal obligations. We do not sell your personal information.\n\n## Your choices\nYou can ask us to access or delete the personal information we hold about you by contacting us through the Contact page.",
    terms:
      "## Using this site\nBy placing an order you agree to these terms. Prices are shown in the currency displayed on the site and include the full price of the product. Any applicable taxes are calculated at checkout before you pay.\n\n## Digital delivery\nProducts are delivered electronically. Access to your purchase is available from your order page once payment has been confirmed.\n\n## Product information\nWe aim to describe every product accurately. Please review the specifications and sample pages before purchasing.\n\n## Contact\nQuestions about these terms can be sent through the Contact page.",
    refund:
      "## Digital products\nBecause a digital file cannot be returned once it has been downloaded, we review refund requests individually.\n\n## When to contact us\nPlease get in touch if the file is damaged or will not open, you were charged more than once, or you purchased the wrong item by mistake.\n\n## How to request a refund\nUse the Contact page, choose 'Refund request' and include your order number. Approved refunds are returned to the original payment method through our payment provider. Your bank or card issuer controls how long it takes to appear.\n\n## Your statutory rights\nThis policy does not affect any rights you have under the consumer law that applies where you live.",
    licence:
      "## Personal licence\nWhen you purchase a Rorn product you receive a non-exclusive, non-transferable licence to use it for your own personal, non-commercial use.\n\n## You may\nDownload the product, keep copies for your own backup and read or print it for yourself.\n\n## You may not\nResell, redistribute, share, publish or upload the product or any part of it, or use it to create products you sell.\n\n## Ownership\nAll content remains the property of Rorn. Purchasing a product does not transfer copyright.",
  },
};

export const getSettings = cache(async (): Promise<Settings> => {
  let rows: { key: string; value: unknown }[] = [];
  try {
    rows = await db.select().from(siteSettings);
  } catch {
    return DEFAULTS;
  }
  const merged: Record<string, unknown> = { ...DEFAULTS };
  for (const r of rows) {
    if (r.key === "policies") merged.policies = { ...DEFAULTS.policies, ...(r.value as object) };
    else if (r.key in DEFAULTS) merged[r.key] = r.value;
  }
  return merged as Settings;
});

export async function saveSettings(patch: Partial<Settings>) {
  for (const [key, value] of Object.entries(patch)) {
    await db
      .insert(siteSettings)
      .values({ key, value: value as object })
      .onConflictDoUpdate({ target: siteSettings.key, set: { value: value as object } });
  }
}
