import { SITE_CONFIG } from '../data/config';
import { db } from '../lib/db';

/**
 * Forma unificada de un recurso de la Zona Lab. Vive en Supabase.
 */
export interface Recurso {
  id: string;
  slug: string;
  title: string;
  sourceUrl: string;
  sourceType: 'youtube' | 'web' | 'herramienta';
  sourceTitle: string;
  videoId?: string;
  description: string;
  body: string;
  categories: string[];
  /** Temas compartidos con el Blog (puente de similitud). */
  topicos?: string[];
  coverUrl?: string;
  createdAt: Date;
  draft: boolean;
}

let cache: Promise<Recurso[]> | null = null;

async function loadRecursos(): Promise<Recurso[]> {
  const items: Recurso[] = [];

  try {
    const { data, error } = await db
      .from('recursos')
      .select(
        'id, slug, title, source_url, source_type, source_title, video_id, description, body_markdown, categories, topicos, cover_url, created, draft'
      )
      .eq('site', SITE_CONFIG.siteId)
      .eq('draft', false)
      .order('created', { ascending: false });

    if (error) throw error;
    for (const row of data ?? []) {
      items.push({
        id: row.id,
        slug: row.slug,
        title: row.title,
        sourceUrl: row.source_url ?? '',
        sourceType: row.source_type === 'youtube' ? 'youtube' : row.source_type === 'herramienta' ? 'herramienta' : 'web',
        sourceTitle: row.source_title ?? '',
        videoId: row.video_id ?? undefined,
        description: row.description ?? '',
        body: row.body_markdown ?? '',
        categories: Array.isArray(row.categories) ? row.categories : [],
        topicos: Array.isArray(row.topicos) ? row.topicos : undefined,
        coverUrl: row.cover_url ?? undefined,
        createdAt: new Date(row.created),
        draft: row.draft ?? false,
      });
    }
  } catch (e) {
    const message = (e as Error)?.message ?? String(e);
    console.warn('No se pudieron cargar los recursos de Supabase:', message);
    throw new Error(`No se pudieron cargar los recursos de Supabase: ${message}`);
  }

  return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export function getRecursos(): Promise<Recurso[]> {
  cache ??= loadRecursos();
  return cache;
}

export function formatFecha(date: Date): string {
  return new Intl.DateTimeFormat('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date);
}
