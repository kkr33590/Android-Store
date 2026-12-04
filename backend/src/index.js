
const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: JSON_HEADERS
  });
}

function validPackageName(value) {
  return typeof value === "string" &&
    /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)+$/.test(value) &&
    value.length <= 255;
}

function extractPackage(input) {
  let url;

  try {
    url = new URL(input);
  } catch {
    throw new Error("Invalid URL format.");
  }

  if (
    url.protocol === "market:" &&
    url.hostname === "details"
  ) {
    const id = url.searchParams.get("id");
    if (validPackageName(id)) return id;
  }

  if (
    url.protocol !== "https:" ||
    !["play.google.com", "www.play.google.com"].includes(url.hostname) ||
    url.pathname !== "/store/apps/details"
  ) {
    throw new Error("Please enter a valid Google Play Store app URL.");
  }

  const id = url.searchParams.get("id");

  if (!validPackageName(id)) {
    throw new Error("A valid Android package ID was not found.");
  }

  return id;
}

async function fetchJSON(url, headers = {}) {
  const response = await fetch(url, {
    headers: {
      "Accept": "application/json",
      ...headers
    },
    signal: AbortSignal.timeout(9000)
  });

  if (!response.ok) {
    throw new Error(`Provider returned HTTP ${response.status}`);
  }

  return response.json();
}

async function findFDroid(packageName) {
  try {
    const data = await fetchJSON(
      `https://f-droid.org/api/v1/packages/${encodeURIComponent(packageName)}`
    );

    const packages = Array.isArray(data.packages)
      ? data.packages
      : [];

    const latest = packages[0] || {};

    return {
      app: {
        name: data.name || packageName,
        developer: data.authorName || data.author || "",
        icon: typeof data.icon === "string" &&
          data.icon.startsWith("https://")
            ? data.icon
            : "",
        version: latest.versionName || "",
        versionCode: latest.versionCode ?? "",
        metadataSource: "F-Droid"
      },
      source: {
        source: "F-Droid",
        title: data.name || packageName,
        version: latest.versionName || "",
        url: `https://f-droid.org/packages/${encodeURIComponent(packageName)}/`,
        downloadAvailable: false,
        note: "Official F-Droid listing. Use its official download options."
      }
    };
  } catch {
    return null;
  }
}

async function findGitHub(packageName) {
  try {
    const searchUrl =
      `https://api.github.com/search/repositories?q=${encodeURIComponent(
        `"${packageName}"`
      )}&per_page=5`;

    const search = await fetchJSON(searchUrl, {
      "Accept": "application/vnd.github+json",
      "User-Agent": "APKVault-App"
    });

    const repositories = (search.items || []).slice(0, 5);

    const releaseResults = await Promise.all(
      repositories.map(async repo => {
        try {
          const releases = await fetchJSON(
            `https://api.github.com/repos/${repo.full_name}/releases?per_page=5`,
            {
              "Accept": "application/vnd.github+json",
              "User-Agent": "APKVault-App"
            }
          );

          return releases
            .filter(release => !release.draft && release.assets)
            .flatMap(release => {
              const apkAssets = release.assets.filter(asset =>
                asset.name.toLowerCase().endsWith(".apk")
              );

              return apkAssets.map(asset => ({
                source: "GitHub",
                title: repo.full_name,
                version: release.tag_name || "",
                url: release.html_url,
                downloadAvailable: true,
                assetName: asset.name,
                note: "Developer-published GitHub release. Verify before installing."
              }));
            });
        } catch {
          return [];
        }
      })
    );

    return releaseResults.flat();
  } catch {
    return [];
  }
}

async function resolveApp(request) {
  const requestUrl = new URL(request.url);
  const input = requestUrl.searchParams.get("url");

  if (!input || input.length > 2048) {
    return json({ error: "A valid Play Store URL is required." }, 400);
  }

  let packageName;

  try {
    packageName = extractPackage(input);
  } catch (error) {
    return json({ error: error.message }, 400);
  }

  const playUrl =
    `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageName)}`;

  const [fdroidResult, githubSources] = await Promise.all([
    findFDroid(packageName),
    findGitHub(packageName)
  ]);

  const sources = [];

  if (fdroidResult) {
    sources.push(fdroidResult.source);
  }

  sources.push(...githubSources);

  const app = fdroidResult?.app || {
    name: packageName,
    developer: "",
    icon: "",
    version: "",
    versionCode: "",
    metadataSource: "Package ID only"
  };

  return json({
    success: true,
    app: {
      ...app,
      packageName,
      playUrl
    },
    sources,
    message: sources.length
      ? "Supported sources found."
      : "No matching supported release found."
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return json({
        success: true,
        service: "APKVault API",
        version: "1.0.0"
      });
    }

    if (url.pathname === "/api/resolve") {
      if (request.method !== "GET") {
        return json({ error: "Method not allowed." }, 405);
      }

      try {
        return await resolveApp(request);
      } catch {
        return json({
          error: "Unable to search right now. Please try again."
        }, 502);
      }
    }

    if (url.pathname.startsWith("/api/")) {
      return json({ error: "API endpoint not found." }, 404);
    }

    return env.ASSETS.fetch(request);
  }
};
