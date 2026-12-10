const mangayomiSources = [
  {
    name: "PornhwaDB",
    id: 810599156,
    lang: "en",
    baseUrl: "https://pornhwareader.com",
    apiUrl: "",
    iconUrl: "https://www.google.com/s2/favicons?sz=128&domain=pornhwareader.com",
    typeSource: "single",
    isManga: true,
    version: "0.1.1",
    dateFormat: "",
    dateFormatLocale: "",
    pkgPath: "manga/src/en/pornhwareader.js",
    notes: "Fixes series-vs-chapter listing links and detail title field. Complete chapter page extraction still needs live verification."
  }
];

class DefaultExtension extends MProvider {
  getHeaders(url) {
    return {
      "Referer": this.source.baseUrl + "/",
      "User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36"
    };
  }

  absoluteUrl(url) {
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    return this.source.baseUrl + (url.startsWith("/") ? url : "/" + url);
  }

  async fetchDocument(url) {
    const response = await new Client().get(this.absoluteUrl(url), this.getHeaders(url));
    return new Document(response.body);
  }

  async getListing(url) {
    const doc = await this.fetchDocument(url);
    const list = [];
    const seen = new Set();

    // Only series detail links; do not mistake chapter URLs for series entries.
    for (const a of doc.select('a[href*="/series/"]')) {
      const link = a.getHref;
      if (!link || !/\/series\/\d+\/[^/?#]+\/?(?:[?#].*)?$/.test(link)) continue;
      if (seen.has(link)) continue;

      const img = a.selectFirst("img");
      const imageUrl = img
        ? (img.getSrc || img.attr("data-src") || img.attr("data-lazy-src") || img.attr("src") || "")
        : "";
      const name = (a.text || (img ? (img.attr("alt") || "") : "")).trim();
      if (!name || name.toLowerCase() === "start reading") continue;

      seen.add(link);
      const absolute = this.absoluteUrl(link);
      list.push({
        name,
        url: absolute,
        link: absolute,
        imageUrl: this.absoluteUrl(imageUrl)
      });
    }

    return { list, hasNextPage: false };
  }

  async getPopular(page) {
    return await this.getListing("/");
  }

  get supportsLatest() {
    return true;
  }

  async getLatestUpdates(page) {
    return await this.getListing("/");
  }

  async search(query, page, filters) {
    const url = "/search?q=" + encodeURIComponent(query || "") + "&page=" + (page || 1);
    return await this.getListing(url);
  }

  async getDetail(url) {
    const doc = await this.fetchDocument(url);
    const titleNode = doc.selectFirst("h1");
    const title = titleNode ? titleNode.text.trim() : "";
    const meta = doc.selectFirst('meta[name="description"]');
    const description = meta ? meta.attr("content") : "";
    const cover = doc.selectFirst('meta[property="og:image"]');
    const imageUrl = cover ? cover.attr("content") : "";

    const chapters = [];
    const seen = new Set();
    for (const a of doc.select('a[href*="/chapter-"]')) {
      const link = a.getHref;
      const name = (a.text || "").trim();
      if (!link || !name || seen.has(link)) continue;
      seen.add(link);
      chapters.push({ name, url: this.absoluteUrl(link) });
    }

    return {
      title,
      name: title,
      link: this.absoluteUrl(url),
      description,
      imageUrl,
      status: 5,
      genre: [],
      chapters
    };
  }

  async getPageList(url) {
    const doc = await this.fetchDocument(url);
    const pages = [];
    const seen = new Set();

    for (const img of doc.select("img")) {
      const candidates = [
        img.getSrc,
        img.attr("data-src"),
        img.attr("data-lazy-src"),
        img.attr("data-original"),
        img.attr("src")
      ];
      for (const candidate of candidates) {
        if (!candidate) continue;
        const absolute = this.absoluteUrl(candidate);
        if (!absolute.includes("/pages/") || seen.has(absolute)) continue;
        seen.add(absolute);
        pages.push(absolute);
      }
    }
    return pages;
  }
}
