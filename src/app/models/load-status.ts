// Gemeinsamer Ladezustand aller Seiten. Die Detailseite kennt zusaetzlich 'not-found'.
export type LoadStatus = 'loading' | 'error' | 'ok';
