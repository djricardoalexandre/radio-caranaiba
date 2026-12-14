const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const feedUrls = [
  "https://fatoreal.com.br/feed/",
  "https://fatoreal.com.br/category/regional/feed/",
];

const allowedArticleHosts = new Set(["fatoreal.com.br", "www.fatoreal.com.br"]);
const allowedImageHosts = new Set(["fatoreal.com.br", "www.fatoreal.com.br", "cdn.fatoreal.com.br"]);

type NewsItem = {
  title: string;
  link: string;
  excerpt: string;
  publishedAt: string;
  imageUrl: string | null;
  category: string;
};

function cleanText(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function textContent(parent: Element, tagName: string): string {
  return parent.getElementsByTagName(tagName)[0]?.textContent?.trim() ?? "";
}

function allowedUrl(value: string, hosts: Set<string>): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && hosts.has(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}

function parseFeed(xml: string, feedUrl: string): NewsItem[] {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (!document) return [];

  return Array.from(document.getElementsByTagName("item")).map((item) => {
    const link = allowedUrl(textContent(item, "link"), allowedArticleHosts);
    if (!link) return null;

    const description = textContent(item, "description");
    const mediaContent = item.getElementsByTagName("media:content")[0]?.getAttribute("url") ?? "";
    const enclosure = item.getElementsByTagName("enclosure")[0]?.getAttribute("url") ?? "";
    const imageUrl = allowedUrl(mediaContent || enclosure, allowedImageHosts);
    const category = feedUrl.includes("regional") ? "Regional" : textContent(item, "category") || "Fato Real";
    const publishedAt = textContent(item, "pubDate") || textContent(item, "dc:date");

    return {
      title: cleanText(textContent(item, "title")),
      link,
      excerpt: cleanText(description).slice(0, 190),
      publishedAt,
      imageUrl,
      category,
    } satisfies NewsItem;
  }).filter((item): item is NewsItem => item !== null && item.title.length > 0);
}

async function fetchFeed(url: string): Promise<NewsItem[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/rss+xml, application/xml, text/xml" },
      signal: controller.signal,
    });
    if (!response.ok) return [];
    return parseFeed(await response.text(), url);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  if (request.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const feeds = await Promise.all(feedUrls.map(fetchFeed));
    const uniqueItems = new Map<string, NewsItem>();
    feeds.flat().forEach((item) => uniqueItems.set(item.link, item));
    const items = Array.from(uniqueItems.values())
      .sort((first, second) => Date.parse(second.publishedAt) - Date.parse(first.publishedAt))
      .slice(0, 6);

    return new Response(JSON.stringify({ items, source: "Fato Real", updatedAt: new Date().toISOString() }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ error: "News are temporarily unavailable" }), {
      status: 502,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
