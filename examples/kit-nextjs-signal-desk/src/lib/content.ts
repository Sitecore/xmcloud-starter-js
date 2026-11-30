export const locales = ['en', 'es'] as const;
export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return value === 'en' || value === 'es';
}

export const sitecoreLanguages: Record<Locale, string> = { en: 'en', es: 'es-ES' };

export const copy = {
  en: {
    loading: 'Loading…',
    shop: 'Shop', guides: 'Guides', resources: 'Resources', business: 'For business', cart: 'Cart', signIn: 'Sign in',
    signOut: 'Sign out', search: 'Search', searchPlaceholder: 'Search products and guides',
    title: 'Better gear. Better work.', intro: 'Considered audio and workspace essentials for wherever work happens.',
    visitor: 'Workspace essentials', shortlist: 'Featured gear', feature: 'Explore the collection',
    noGuides: 'No guides are available yet.',
    product: 'Relay Wireless Headphones', productIntro: 'Quiet focus for calls, commutes, and everything in between.',
    productSpecs: 'Active noise cancellation · Bluetooth multipoint · Up to 32 hours of playback',
    add: 'Add to cart', empty: 'Your cart is empty.', quantity: 'Quantity', remove: 'Remove',
    demoStock: 'Demo stock', outOfStock: 'Out of stock',
    stockChanged: 'There isn’t enough demo stock for that quantity. Review your cart before checking out.',
    checkout: 'Checkout', complete: 'Complete demo checkout', confirmation: 'Demo checkout complete.',
    checkoutNote: 'Review your items and use the demo checkout to see the confirmation screen.',
    noResults: 'No matches. Try “headphones” or “meeting”.', products: 'Products', all: 'All',
    businessTitle: 'Better meetings start here.', businessIntro: 'Outfit a six-person room with a wide-angle camera, tabletop microphone, and shared display.',
    quote: 'Request a demo quote', company: 'Company', rooms: 'Rooms', quoteDone: 'Demo quote request complete.',
    businessAccess: 'Sign in with your business buyer account to request a quote.',
    businessOffer: 'Build your next meeting room.', consumerOffer: 'Find your focus.', regionOffer: 'Workspace installation in New York.',
    market: 'Market', national: 'All markets', ny: 'New York', total: 'Total',
    authUnavailable: 'Storefront sign-in is awaiting Auth0 setup.',
  },
  es: {
    loading: 'Cargando…',
    shop: 'Tienda', guides: 'Guías', resources: 'Recursos', business: 'Para empresas', cart: 'Carrito', signIn: 'Iniciar sesión',
    signOut: 'Cerrar sesión', search: 'Buscar', searchPlaceholder: 'Busca productos y guías',
    title: 'Mejor equipo. Mejor trabajo.', intro: 'Audio y accesorios de oficina para trabajar desde cualquier lugar.',
    visitor: 'Accesorios de oficina', shortlist: 'Equipo destacado', feature: 'Explorar la colección',
    noGuides: 'Todavía no hay guías disponibles.',
    product: 'Auriculares inalámbricos Relay', productIntro: 'Concéntrate durante llamadas, viajes y jornadas de trabajo.',
    productSpecs: 'Cancelación activa de ruido · Bluetooth multipunto · Hasta 32 horas de reproducción',
    add: 'Añadir al carrito', empty: 'Tu carrito está vacío.', quantity: 'Cantidad', remove: 'Eliminar',
    demoStock: 'Stock de demostración', outOfStock: 'Agotado',
    stockChanged: 'No hay suficiente stock de demostración para esa cantidad. Revisa el carrito antes de finalizar la compra.',
    checkout: 'Finalizar compra', complete: 'Completar compra de demostración', confirmation: 'Compra de demostración completada.',
    checkoutNote: 'Revisa los artículos y completa la compra de demostración para ver la confirmación.',
    noResults: 'Sin resultados. Prueba «auriculares» o «reuniones».', products: 'Productos', all: 'Todo',
    businessTitle: 'Las mejores reuniones empiezan aquí.', businessIntro: 'Equipa una sala de seis personas con una cámara gran angular, un micrófono de mesa y una pantalla compartida.',
    quote: 'Solicitar una cotización de demostración', company: 'Empresa', rooms: 'Salas', quoteDone: 'Solicitud de cotización de demostración completada.',
    businessAccess: 'Inicia sesión con tu cuenta de empresa para solicitar una cotización.',
    businessOffer: 'Equipa tu próxima sala de reuniones.', consumerOffer: 'Encuentra tu concentración.', regionOffer: 'Instalación de oficinas en Nueva York.',
    market: 'Mercado', national: 'Todos los mercados', ny: 'Nueva York', total: 'Total',
    authUnavailable: 'El inicio de sesión está pendiente de la configuración de Auth0.',
  },
};

export type AssetName = 'workspace' | 'relay' | 'anchor';
type ListingText = { title: string; summary: string; details: string };
type Listing = Record<Locale, ListingText> & { path: string; asset: AssetName };
export type Product = Listing & { sku: string; price: number };

export const products: Product[] = [
  {
    path: 'shop/relay-headphones', asset: 'relay', sku: 'SD-RELAY-01', price: 249,
    en: { title: copy.en.product, summary: copy.en.productIntro, details: copy.en.productSpecs },
    es: { title: copy.es.product, summary: copy.es.productIntro, details: copy.es.productSpecs },
  },
  {
    path: 'shop/anchor-usb-c-dock', asset: 'anchor', sku: 'SD-ANCHOR-01', price: 179,
    en: {
      title: 'Anchor USB-C Dock',
      summary: 'Connect a display, wired network, and desk accessories to a compatible laptop with one USB-C cable.',
      details: 'Up to 85 W USB-C charging · One HDMI display up to 4K at 60 Hz · Gigabit Ethernet · Two USB-A ports',
    },
    es: {
      title: 'Estación de conexión USB-C Anchor',
      summary: 'Conecta una pantalla, una red cableada y accesorios de escritorio a un portátil compatible con un solo cable USB-C.',
      details: 'Carga USB-C de hasta 85 W · Una pantalla HDMI de hasta 4K a 60 Hz · Gigabit Ethernet · Dos puertos USB-A',
    },
  },
];

export const storefrontPaths = ['', 'shop', ...products.map(({ path }) => path),
  'resources', 'business'];

export function isGuidePath(path: string) {
  return /^resources\/[^/]+(?:\/[^/]+)?$/i.test(path);
}

export function formatPrice(locale: Locale, amount: number) {
  return Intl.NumberFormat(locale, { currency: 'USD', style: 'currency', minimumFractionDigits: 0 }).format(amount);
}
