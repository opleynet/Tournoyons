const ENT: Record<string, string> = { '&amp;': '&', '&#39;': "'", '&apos;': "'", '&quot;': '"', '&nbsp;': ' ', '&lt;': '<', '&gt;': '>' };

export const decode = (s: string) => s.replace(/&(?:amp|#39|apos|quot|nbsp|lt|gt);/g, (m) => ENT[m]!);

/** Texte brut d'une page : sans scripts, styles ni balises, espaces réduits. */
export const toText = (html: string) =>
  decode(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

export const MAX_BYTES = 2_000_000;
