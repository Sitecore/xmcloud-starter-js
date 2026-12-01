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
    productDetails: 'Product details',
    add: 'Add to cart', empty: 'Your cart is empty.', quantity: 'Quantity', remove: 'Remove',
    demoStock: 'Demo stock', outOfStock: 'Out of stock',
    updateQuantity: 'Update', orderSummary: 'Order summary', continueShopping: 'Continue shopping',
    unitPrice: 'each', itemUnavailable: 'Currently unavailable',
    stockChanged: 'There isn’t enough demo stock for that quantity. Review your cart before checking out.',
    checkout: 'Checkout', complete: 'Complete demo checkout', confirmation: 'Demo checkout complete.',
    checkoutNote: 'Review your items and use the demo checkout to see the confirmation screen.',
    noResults: 'No matches. Try “headphones” or “meeting”.', products: 'Products', all: 'All',
    searchStart: 'Enter a product name, SKU, or topic to get started.',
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
    productDetails: 'Detalles del producto',
    add: 'Añadir al carrito', empty: 'Tu carrito está vacío.', quantity: 'Cantidad', remove: 'Eliminar',
    demoStock: 'Stock de demostración', outOfStock: 'Agotado',
    updateQuantity: 'Actualizar', orderSummary: 'Resumen del pedido', continueShopping: 'Seguir comprando',
    unitPrice: 'por unidad', itemUnavailable: 'No disponible en este momento',
    stockChanged: 'No hay suficiente stock de demostración para esa cantidad. Revisa el carrito antes de finalizar la compra.',
    checkout: 'Finalizar compra', complete: 'Completar compra de demostración', confirmation: 'Compra de demostración completada.',
    checkoutNote: 'Revisa los artículos y completa la compra de demostración para ver la confirmación.',
    noResults: 'Sin resultados. Prueba «auriculares» o «reuniones».', products: 'Productos', all: 'Todo',
    searchStart: 'Introduce un nombre de producto, una referencia o un tema.',
    businessTitle: 'Las mejores reuniones empiezan aquí.', businessIntro: 'Equipa una sala de seis personas con una cámara gran angular, un micrófono de mesa y una pantalla compartida.',
    quote: 'Solicitar una cotización de demostración', company: 'Empresa', rooms: 'Salas', quoteDone: 'Solicitud de cotización de demostración completada.',
    businessAccess: 'Inicia sesión con tu cuenta de empresa para solicitar una cotización.',
    businessOffer: 'Equipa tu próxima sala de reuniones.', consumerOffer: 'Encuentra tu concentración.', regionOffer: 'Instalación de oficinas en Nueva York.',
    market: 'Mercado', national: 'Todos los mercados', ny: 'Nueva York', total: 'Total',
    authUnavailable: 'El inicio de sesión está pendiente de la configuración de Auth0.',
  },
};

export type AssetName = 'workspace' | 'relay' | 'anchor';
export const storefrontPaths = ['', 'shop', 'resources', 'business'];
export const productDetailsPage = 'product-details';
export const commercePages: readonly string[] = ['shop', 'search', 'cart', productDetailsPage];

export function isGuidePath(path: string) {
  return /^resources\/[^/]+(?:\/[^/]+)?$/i.test(path);
}

export function formatPrice(locale: Locale, amount: number) {
  return Intl.NumberFormat(locale, { currency: 'USD', style: 'currency', minimumFractionDigits: 0 }).format(amount);
}
