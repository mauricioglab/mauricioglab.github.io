/**
 * URL optimizada de una imagen pública de Supabase Storage (render de Storage/imgproxy).
 * - Sin alto: escala manteniendo la proporción (p. ej. la portada del Blog a 800 px de ancho).
 * - Con alto: recorta a ese cuadro; para el mosaico de Eventos alcanza con el ancho.
 * Si la URL no es de Storage público, se devuelve tal cual.
 */
export function imagenOptimizada(
  url: string | undefined | null,
  ancho: number,
  alto?: number,
  calidad = 75,
): string {
  if (!url) return '';
  try {
    const u = new URL(url);
    if (!u.pathname.includes('/storage/v1/object/public/')) return url;
    u.pathname = u.pathname.replace('/storage/v1/object/public/', '/storage/v1/render/image/public/');
    u.searchParams.set('width', String(ancho));
    if (alto) {
      u.searchParams.set('height', String(alto));
      u.searchParams.set('resize', 'cover');
    }
    u.searchParams.set('quality', String(calidad));
    return u.toString();
  } catch {
    return url;
  }
}
