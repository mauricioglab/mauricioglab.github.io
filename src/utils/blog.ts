import { getCollection } from 'astro:content';
import type { CollectionEntry } from 'astro:content';
import { db } from '../lib/db';
import { SITE_CONFIG } from '../data/config';
import { normalizeCategories } from '../data/blog-categories';

/**
 * Forma unificada de un post de blog: puede venir de un archivo markdown local
 * (source: 'local') o de la base de datos de Supabase (source: 'db').
 */
export interface BlogPost {
  slug: string;
  title: string;
  pubDate: Date;
  author: string;
  categories: string[];
  /** Temas compartidos con la Zona Lab (puente de similitud). */
  topicos?: string[];
  description: string;
  body: string;
  /** URL de la tapa cuando el post vive en la BD (Storage de Supabase). */
  coverUrl?: string;
  /** Imagen local (astro:assets) cuando el post es markdown legacy. */
  localImage?: CollectionEntry<'blog'>['data']['image'];
  /** URL del archivo de presentación (PPT/PPTX o HTML) adjunto al post. */
  presentationUrl?: string;
  /** Tipo del archivo adjunto: 'pptx' | 'ppt' | 'html'. */
  presentationType?: string;
  source: 'local' | 'db';
}

let cache: Promise<BlogPost[]> | null = null;

async function loadBlogPosts(): Promise<BlogPost[]> {
  const posts: BlogPost[] = [];

  // Posts locales (markdown legacy en src/content/blog)
  try {
    const localPosts = await getCollection('blog', ({ data }) => !data.draft);
    for (const post of localPosts) {
      posts.push({
        slug: post.slug,
        title: post.data.title,
        pubDate: post.data.pubDate,
        author: post.data.author,
        categories: normalizeCategories(post.data.categories),
        topicos: Array.isArray(post.data.topicos) ? post.data.topicos : undefined,
        description: post.data.description,
        body: post.body,
        localImage: post.data.image,
        source: 'local',
      });
    }
  } catch (e) {
    console.warn('No se pudieron cargar los posts locales:', e);
  }

  // Posts desde Supabase (solo publicados)
  try {
    const { data, error } = await db
      .from('blogs')
      .select(
        'slug, title, pub_date, author, categories, topicos, description, body_markdown, cover_url, presentation_url, presentation_type'
      )
      .eq('site', SITE_CONFIG.siteId)
      .eq('draft', false);

    if (error) throw error;
    for (const row of data ?? []) {
      posts.push({
        slug: row.slug,
        title: row.title,
        pubDate: /^\d{4}-\d{2}-\d{2}$/.test(row.pub_date) ? new Date(`${row.pub_date}T00:00:00`) : new Date(row.pub_date),
        author: row.author,
        categories: normalizeCategories(Array.isArray(row.categories) ? row.categories : []),
        topicos: Array.isArray(row.topicos) ? row.topicos : undefined,
        description: row.description ?? '',
        body: row.body_markdown ?? '',
        coverUrl: row.cover_url ?? undefined,
        presentationUrl: row.presentation_url ?? undefined,
        presentationType: row.presentation_type ?? undefined,
        source: 'db',
      });
    }
  } catch (e) {
    const message = (e as Error)?.message ?? String(e);
    console.warn('No se pudieron cargar los posts de Supabase:', message);
    throw new Error(`No se pudieron cargar los posts de Supabase: ${message}`);
  }

  return posts.sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());
}

export function getBlogPosts(): Promise<BlogPost[]> {
  cache ??= loadBlogPosts();
  return cache;
}

export function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(date);
}

/**
 * Calculates estimated reading time in minutes
 * @param content - The content to analyze
 * @returns Reading time in minutes (minimum 1)
 */
export function calculateReadingTime(content: string): number {
  if (!content || content.trim().length === 0) return 1;

  const wordsPerMinute = 200;
  const words = content.trim().split(/\s+/).filter(word => word.length > 0).length;
  return Math.max(1, Math.ceil(words / wordsPerMinute));
}

/**
 * Normalizes baseUrl to always end with a slash
 */
export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
}
