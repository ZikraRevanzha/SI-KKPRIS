"""
View catch-all untuk menyajikan berkas index.html SPA React hasil build produksi (frontend/dist/).
"""

from django.conf import settings
from django.http import HttpResponse
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET


@require_GET
@never_cache
def spa_index_view(request) -> HttpResponse:
    """Mengembalikan frontend/dist/index.html untuk seluruh rute SPA non-/api/."""
    dist_dir = getattr(settings, 'WEB_DIST_DIR', None)
    index_path = dist_dir / 'index.html' if dist_dir else None
    if index_path and index_path.is_file():
        html = index_path.read_text(encoding='utf-8')
        return HttpResponse(html, content_type='text/html; charset=utf-8')

    return HttpResponse(
        'Build produksi frontend belum tersedia. Jalankan "cd frontend && npm run build" terlebih dahulu.',
        status=503,
        content_type='text/plain; charset=utf-8',
    )
