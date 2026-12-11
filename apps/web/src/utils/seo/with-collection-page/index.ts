import type { CollectionItem } from '../json-ld';
import type { Metadata } from '../metadata';

// Attaches a CollectionPage JSON-LD (with an ItemList of the listed entries) to a
// section page's metadata. Items are per-request data, so the static section metadata
// is extended at the page. Pure.
export const withCollectionPage = (metadata: Metadata, name: string, items?: readonly CollectionItem[]): Metadata => ({
  ...metadata,
  structuredData: items === undefined ? { type: 'collectionPage', name } : { type: 'collectionPage', name, items },
});
