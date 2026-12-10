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
    version: "0.1.0",
    dateFormat: "",
    dateFormatLocale: "",
    pkgPath: "manga/src/en/pornhwareader.js",
    notes: "Initial community source. Page extraction requires live-site verification."
  }
];

class DefaultExtension extends MProvider {
  getHeaders(url) {
    return {
      "Referer": this.source.baseUrl + "/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36"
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

    for (const a of doc.select('a[href*="/series/"]')) {
      const link = a.getHref;
      if (!link || seen.has(link)) continue;
      seen.add(link);

      const name = (a.text || "").trim();
      const img = a.selectFirst("img");
      let imageUrl = img ? (img.getSrc || img.attr("data-src") || "") : "";

      if (!name) continue;
      list.push({
        name,
        link: this.absoluteUrl(link),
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
    const url = "/search?q=" + encodeURIComponent(query || "") +
      "&page=" + (page || 1);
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
