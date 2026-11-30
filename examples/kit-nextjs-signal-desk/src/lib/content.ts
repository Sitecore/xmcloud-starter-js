export const locales = ['en', 'es'] as const;
export type Locale = (typeof locales)[number];

export function isLocale(value: string): value is Locale {
  return value === 'en' || value === 'es';
}

export const sitecoreLanguages: Record<Locale, string> = { en: 'en', es: 'es-ES' };

export const copy = {
  en: {
    shop: 'Shop', guides: 'Guides', business: 'For business', cart: 'Cart', signIn: 'Sign in',
    signOut: 'Sign out', search: 'Search', searchPlaceholder: 'Search products and guides',
    title: 'Better gear. Better work.', intro: 'Considered audio and workspace essentials for wherever work happens.',
    visitor: 'Workspace essentials', shortlist: 'Featured gear', feature: 'Explore the collection',
    guide: 'A guide to hybrid meeting rooms', guideIntro: 'What you need to make a six-person room work for everyone.',
    guideBody: 'Start with a wide-angle camera, a display every seat can see, and a microphone that covers the entire table. Use a wired connection for the room system and test with a remote participant before your first meeting.',
    product: 'Relay Wireless Headphones', productIntro: 'Quiet focus for calls, commutes, and everything in between.',
    productSpecs: 'Active noise cancellation · Bluetooth multipoint · Up to 32 hours of playback',
    add: 'Add to cart', empty: 'Your cart is empty.', quantity: 'Quantity', remove: 'Remove',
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
    shop: 'Tienda', guides: 'Guías', business: 'Para empresas', cart: 'Carrito', signIn: 'Iniciar sesión',
    signOut: 'Cerrar sesión', search: 'Buscar', searchPlaceholder: 'Busca productos y guías',
    title: 'Mejor equipo. Mejor trabajo.', intro: 'Audio y accesorios de oficina para trabajar desde cualquier lugar.',
    visitor: 'Accesorios de oficina', shortlist: 'Equipo destacado', feature: 'Explorar la colección',
    guide: 'Guía para salas de reuniones híbridas', guideIntro: 'Lo necesario para equipar una sala de seis personas.',
    guideBody: 'Empieza con una cámara gran angular, una pantalla visible desde cada asiento y un micrófono con cobertura para toda la mesa. Usa una conexión por cable y haz una prueba con un participante remoto antes de la primera reunión.',
    product: 'Auriculares inalámbricos Relay', productIntro: 'Concéntrate durante llamadas, viajes y jornadas de trabajo.',
    productSpecs: 'Cancelación activa de ruido · Bluetooth multipunto · Hasta 32 horas de reproducción',
    add: 'Añadir al carrito', empty: 'Tu carrito está vacío.', quantity: 'Cantidad', remove: 'Eliminar',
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

export const productPath = 'shop/relay-headphones';
export const guidePath = 'guides/hybrid-meeting-rooms';
export const storefrontPaths = ['', 'shop', productPath, 'guides', guidePath, 'business'];
export const productSku = 'SD-RELAY-01';
export const productPrice = 249;

export function formatPrice(locale: Locale, quantity = 1) {
  return Intl.NumberFormat(locale, { currency: 'USD', style: 'currency', maximumFractionDigits: 0 }).format(productPrice * quantity);
}
