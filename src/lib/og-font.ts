let cachedFontData: ArrayBuffer | null = null;

export async function loadKoreanOgFont(): Promise<
  Array<{ name: string; data: ArrayBuffer; style: "normal"; weight: 700 }>
> {
  if (cachedFontData) {
    return [
      {
        name: "NotoSansKR",
        data: cachedFontData,
        style: "normal",
        weight: 700,
      },
    ];
  }

  try {
    const cssRes = await fetch(
      "https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@700&display=swap",
      {
        headers: {
          // Request TrueType/OpenType format supported by Satori
          "User-Agent":
            "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1",
        },
      }
    );
    const css = await cssRes.text();
    const match = css.match(/src:\s*url\(([^)]+)\)\s*format\(['"](?:opentype|truetype|woff)['"]\)/);
    const fontUrl = match?.[1];
    if (fontUrl) {
      const fontRes = await fetch(fontUrl);
      if (fontRes.ok) {
        cachedFontData = await fontRes.arrayBuffer();
        return [
          {
            name: "NotoSansKR",
            data: cachedFontData,
            style: "normal",
            weight: 700,
          },
        ];
      }
    }
  } catch {
    // Fallback to system default font if offline
  }

  return [];
}
