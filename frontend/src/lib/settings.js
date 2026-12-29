import { getApiUrl } from '../utils/api';

// The smallest order in packs, from Admin > Settings. 1 = no minimum. null = could not be loaded: the pages
// then say nothing about a minimum, rather than a wrong number, and the cart asks the server.
export async function fetchMinOrder() {
  try {
    const res = await fetch(`${getApiUrl()}/settings`, { next: { revalidate: 60 } });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()).minOrderPacks || null;
  } catch {
    return null;
  }
}
