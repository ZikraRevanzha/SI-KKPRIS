"""
Root URL configuration for si_kkpris project (API v1 + SPA Produksi satu origin).
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from si_kkpris.spa import spa_index_view

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/v1/', include('koperasi.api.v1.urls')),
]

if settings.API_DOCS_ENABLED:
    urlpatterns += [
        path('api/schema/', SpectacularAPIView.as_view(), name='api_schema'),
        path('api/docs/', SpectacularSwaggerView.as_view(url_name='api_schema'), name='api_docs'),
    ]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# Catch-all SPA React untuk seluruh rute non-API / non-admin / non-static / non-media
urlpatterns += [
    re_path(r'^(?!api/|admin/|static/|media/).*$', spa_index_view, name='spa_index'),
]
