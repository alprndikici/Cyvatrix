
const NVD_ENDPOINT =
  "https://services.nvd.nist.gov/rest/json/cves/2.0";

const cache = new Map();
const CACHE_DURATION = 5 * 60 * 1000;

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });

  res.end(JSON.stringify(data));
}

async function handleNvdSearch(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, {
      message: "Method not allowed."
    });
  }

  const requestUrl = new URL(req.url, "http://localhost");

  const query = (requestUrl.searchParams.get("query") || "")
    .trim();

  if (
    query.length < 3 ||
    query.length > 80 ||
    !/^[a-zA-Z0-9 ._+\-]+$/.test(query)
  ) {
    return sendJson(res, 400, {
      message: "Enter a valid CVE ID or keyword (3-80 characters)."
    });
  }

  const isCve = /^CVE-\d{4}-\d{4,}$/i.test(query);

  if (/^CVE-/i.test(query) && !isCve) {
    return sendJson(res, 400, {
      message: "Invalid CVE ID format."
    });
  }

  const cacheKey = query.toUpperCase();
  const cached = cache.get(cacheKey);

  if (cached && Date.now() - cached.time < CACHE_DURATION) {
    return sendJson(res, 200, cached.data);
  }

  const apiUrl = new URL(NVD_ENDPOINT);

  if (isCve) {
    apiUrl.searchParams.set("cveId", query.toUpperCase());
  } else {
    apiUrl.searchParams.set("keywordSearch", query);
    apiUrl.searchParams.set("resultsPerPage", "5");
  }

  try {
    const response = await fetch(apiUrl, {
      headers: {
        "Accept": "application/json"
      },
      signal: AbortSignal.timeout(15000)
    });

    if (response.status === 429) {
      return sendJson(res, 503, {
        message: "NVD rate limit reached. Try again later."
      });
    }

    if (!response.ok) {
      console.error("NVD HTTP error:", response.status);

      return sendJson(res, 502, {
        message: "NVD service is temporarily unavailable."
      });
    }

    const rawData = await response.json();

    const results = (rawData.vulnerabilities || [])
      .slice(0, 5)
      .map(item => {
        const cve = item.cve;

        const metrics = cve.metrics || {};

        const cvss =
          metrics.cvssMetricV40?.[0] ||
          metrics.cvssMetricV31?.[0] ||
          metrics.cvssMetricV30?.[0] ||
          metrics.cvssMetricV2?.[0];

        const description =
          cve.descriptions?.find(d => d.lang === "en")?.value ||
          "No English description available.";

        return {
          id: cve.id,
          description,
          published: cve.published,
          lastModified: cve.lastModified,
          severity:
            cvss?.cvssData?.baseSeverity ||
            cvss?.baseSeverity ||
            "Not rated",
          score: cvss?.cvssData?.baseScore ?? null
        };
      });

    const result = {
      totalResults: rawData.totalResults || 0,
      results
    };

    cache.set(cacheKey, {
      time: Date.now(),
      data: result
    });

    if (cache.size > 100) {
      cache.delete(cache.keys().next().value);
    }

    return sendJson(res, 200, result);

  } catch (error) {
    console.error("NVD request error:", error.message);

    return sendJson(res, 502, {
      message: "Unable to retrieve vulnerability data."
    });
  }
}

module.exports = handleNvdSearch;
