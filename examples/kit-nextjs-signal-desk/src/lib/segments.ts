export const segments = {
  home_office: {
    audience: 'consumer', field: 'HomeOfficePromotion', path: 'shop/relay-headphones',
    en: { message: 'Find your focus in the home office.', cta: 'Shop Relay headphones' },
    es: { message: 'Concéntrate en tu oficina en casa.', cta: 'Ver auriculares Relay' },
  },
  hybrid_worker: {
    audience: 'consumer', field: 'HybridWorkerPromotion', path: 'shop',
    en: { message: 'Bring your workspace wherever work takes you.', cta: 'Shop workspace gear' },
    es: { message: 'Lleva tu oficina contigo adonde trabajes.', cta: 'Ver equipos de oficina' },
  },
  meeting_room_buyer: {
    audience: 'business_buyer', field: 'MeetingRoomPromotion', path: 'resources/meeting-rooms',
    en: { message: 'Plan a hybrid meeting room for six.', cta: 'Explore meeting room resources' },
    es: { message: 'Planifica una sala híbrida para seis personas.', cta: 'Ver recursos para salas de reuniones' },
  },
  multi_site_procurement: {
    audience: 'business_buyer', field: 'ProcurementPromotion', path: 'business',
    en: { message: 'Equip meeting rooms across your offices.', cta: 'Request a project quote' },
    es: { message: 'Equipa las salas de reuniones de todas tus oficinas.', cta: 'Solicitar una cotización' },
  },
} as const;

export type DemoSegment = keyof typeof segments;

export function getDemoSegment(audience: 'consumer' | 'business_buyer', claim: unknown) {
  if (typeof claim !== 'string' || !Object.hasOwn(segments, claim)) return undefined;
  const segment = claim as DemoSegment;
  return segments[segment].audience === audience ? segment : undefined;
}
