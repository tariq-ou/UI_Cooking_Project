/** Adds the https:// that is easily left out. Null when nothing was typed. */
export function toWebsite(typed: string | null | undefined): string | null {
  const text = typed?.trim();
  if (!text) return null;
  return /^[a-z][a-z\d+.-]*:(?!\d)/i.test(text) ? text : `https://${text}`;
}

/** "bbcgoodfood.com", or null when it isn't a web page. */
export function websiteName(address: string | null | undefined): string | null {
  if (!address || !/^https?:/i.test(address) || !URL.canParse(address)) return null;
  return new URL(address).hostname.replace(/^www\./, '');
}

/** Whether both go to the same page, whatever was added to the link when it was shared. */
export function isSamePage(one: string | null | undefined, other: string | null | undefined): boolean {
  const page = pageOf(one);
  return page !== null && page === pageOf(other);
}

function pageOf(address: string | null | undefined): string | null {
  const name = websiteName(address);
  return name && (name + new URL(address!).pathname.replace(/\/$/, '')).toLowerCase();
}
