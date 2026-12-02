"""
Django settings for si_kkpris project.
Sistem Informasi Pembiayaan dan Koperasi Syariah (SI-KKPRIS)
Koperasi KKPRIS SMK Negeri 1 Kota Solok
"""

import os
from datetime import timedelta
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from pathlib import Path
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

# Build paths inside the project like this: BASE_DIR / 'subdir'.
BACKEND_DIR = Path(__file__).resolve().parent.parent
BASE_DIR = BACKEND_DIR
PROJECT_ROOT = BACKEND_DIR.parent
WEB_DIST_DIR = PROJECT_ROOT / 'frontend' / 'dist'

# Load environment variables from .env (utamakan backend/.env, fallback ke root implementasi)
_env_path = BACKEND_DIR / '.env'
if not _env_path.exists():
    _env_path = PROJECT_ROOT / '.env'
load_dotenv(_env_path)

def _env_bool(nama: str, default: bool = False, getter=os.getenv) -> bool:
    nilai = getter(nama)
    if nilai is None or nilai.strip() == '':
        return default
    return nilai.strip().lower() in ('true', '1', 'yes')


def _resolusi_konfigurasi_keamanan(getter=os.getenv) -> dict:
    debug = _env_bool('DEBUG', default=False, getter=getter)
    secret_key = (getter('SECRET_KEY') or '').strip()
    if not secret_key:
        raise ImproperlyConfigured(
            'Environment variable SECRET_KEY wajib diatur di environment atau backend/.env.'
        )
    default_https = not debug
    return {
        'DEBUG': debug,
        'SECRET_KEY': secret_key,
        'SESSION_COOKIE_SECURE': _env_bool(
            'SESSION_COOKIE_SECURE', default=default_https, getter=getter
        ),
        'CSRF_COOKIE_SECURE': _env_bool(
            'CSRF_COOKIE_SECURE', default=default_https, getter=getter
        ),
        'SECURE_SSL_REDIRECT': _env_bool(
            'SECURE_SSL_REDIRECT', default=default_https, getter=getter
        ),
    }


# SECURITY WARNING: keep the secret key used in production secret!
# SECURITY WARNING: don't run with debug turned on in production!
_keamanan = _resolusi_konfigurasi_keamanan()
DEBUG = _keamanan['DEBUG']
SECRET_KEY = _keamanan['SECRET_KEY']
SESSION_COOKIE_SECURE = _keamanan['SESSION_COOKIE_SECURE']
CSRF_COOKIE_SECURE = _keamanan['CSRF_COOKIE_SECURE']
SECURE_SSL_REDIRECT = _keamanan['SECURE_SSL_REDIRECT']
TRUSTED_PROXY = _env_bool('TRUSTED_PROXY', default=False)
API_DOCS_ENABLED = _env_bool('API_DOCS_ENABLED', default=False)
SECURE_HSTS_SECONDS = int(os.getenv('SECURE_HSTS_SECONDS', '0') or '0')

ALLOWED_HOSTS = [
    host.strip()
    for host in os.getenv('ALLOWED_HOSTS', '127.0.0.1,localhost').split(',')
    if host.strip()
]

# Aturan bisnis sementara
# PENDING PND-01: margin contoh, BUKAN ketetapan koperasi. Satuan sementara: persen dari pokok
# PER BULAN (flat). Dipakai bila pengajuan tidak menyertakan margin_persen.
try:
    MARGIN_PERSEN_SEMENTARA = Decimal(
        os.getenv('MARGIN_PERSEN_SEMENTARA') or '1.00'
    ).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
except InvalidOperation as exc:
    raise ImproperlyConfigured(
        'MARGIN_PERSEN_SEMENTARA harus berupa angka desimal, contoh: 1.00'
    ) from exc

# Password awal untuk management command seed_master (dibaca dari env, tidak ditulis di kode)
SEED_PASSWORD = os.getenv('SEED_PASSWORD', '').strip()

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'django.contrib.humanize',
    # REST API, JWT Blacklist & OpenAPI / Swagger
    'rest_framework',
    'rest_framework_simplejwt.token_blacklist',
    'drf_spectacular',
    # Aplikasi Utama SI-KKPRIS (16 Model 3NF, Services, API v1 & Template PDF)
    'koperasi.apps.KoperasiConfig',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'si_kkpris.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'si_kkpris.wsgi.application'

# Database Configuration — MySQL 8.0+ (InnoDB, utf8mb4_unicode_ci)
DATABASES = {
    'default': {
        'ENGINE': os.getenv('DB_ENGINE', 'django.db.backends.mysql'),
        'NAME': os.getenv('DB_NAME', 'si_kkpris'),
        'USER': os.getenv('DB_USER', 'root'),
        'PASSWORD': os.getenv('DB_PASSWORD', ''),
        'HOST': os.getenv('DB_HOST', '127.0.0.1'),
        'PORT': os.getenv('DB_PORT', '3306'),
        'OPTIONS': {
            'charset': 'utf8mb4',
            'init_command': "SET sql_mode='STRICT_TRANS_TABLES'",
        },
    }
}

# Password validation & Hashing (PBKDF2 SHA256 saja sesuai NFR Security & AGENTS.md 4.F)
AUTH_USER_MODEL = 'koperasi.Pengguna'

AUTH_PASSWORD_HASHERS = [
    'django.contrib.auth.hashers.PBKDF2PasswordHasher',
]

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

# Internationalization (Bahasa Indonesia & Waktu Indonesia Barat)
LANGUAGE_CODE = 'id'
TIME_ZONE = 'Asia/Jakarta'
USE_I18N = True
USE_TZ = False

# Session Security (FR-AUTH-03: Session Timeout Otomatis 30 Menit)
SESSION_COOKIE_AGE = 1800
SESSION_SAVE_EVERY_REQUEST = True
SESSION_EXPIRE_AT_BROWSER_CLOSE = True

# Static files & Penyajian SPA Produksi (WhiteNoise — satu origin tanpa CORS)
STATIC_URL = '/static/'
STATICFILES_DIRS = []
STATIC_ROOT = BACKEND_DIR / 'staticfiles'
STORAGES = {
    'default': {
        'BACKEND': 'django.core.files.storage.FileSystemStorage',
    },
    'staticfiles': {
        'BACKEND': 'whitenoise.storage.CompressedStaticFilesStorage',
    },
}
WHITENOISE_ROOT = WEB_DIST_DIR if WEB_DIST_DIR.exists() else None

# Media Uploads (Berkas KTP, Agunan, Bukti Transfer, Surat Resign)
MEDIA_URL = 'media/'
MEDIA_ROOT = BACKEND_DIR / 'media'

# Default primary key field type
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# ============================================================================
# Konfigurasi Django REST Framework, SimpleJWT & drf-spectacular (Tahap 9A)
# ============================================================================
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_RENDERER_CLASSES': (
        'rest_framework.renderers.JSONRenderer',
    ),
    'EXCEPTION_HANDLER': 'koperasi.api.v1.exceptions.handler_galat_seragam',
    'DEFAULT_PAGINATION_CLASS': 'koperasi.api.v1.pagination.StandarPagination',
    'PAGE_SIZE': 20,
    'DEFAULT_THROTTLE_RATES': {
        'login': os.getenv('LOGIN_THROTTLE_RATE', '10/min'),
    },
    'DEFAULT_SCHEMA_CLASS': 'drf_spectacular.openapi.AutoSchema',
    'COERCE_DECIMAL_TO_STRING': True,
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=10),
    'REFRESH_TOKEN_LIFETIME': timedelta(minutes=30),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
}

# Pengaturan cookie Refresh Token JWT (httpOnly, SameSite=Strict, Path=/api/v1/auth/)
# Jika JWT_REFRESH_COOKIE_SECURE tidak diatur di env, otomatis Secure=True saat DEBUG=False.
JWT_REFRESH_COOKIE_NAME = 'kkpris_refresh'
JWT_REFRESH_COOKIE_PATH = '/api/v1/auth/'
JWT_REFRESH_COOKIE_SAMESITE = 'Strict'
_jwt_cookie_secure_env = os.getenv('JWT_REFRESH_COOKIE_SECURE')
JWT_REFRESH_COOKIE_SECURE = (
    _env_bool('JWT_REFRESH_COOKIE_SECURE')
    if _jwt_cookie_secure_env is not None and _jwt_cookie_secure_env.strip() != ''
    else None
)

SPECTACULAR_SETTINGS = {
    'TITLE': 'SI-KKPRIS API',
    'DESCRIPTION': (
        'REST API Sistem Informasi Pembiayaan dan Koperasi Syariah (SI-KKPRIS) '
        '— Koperasi KKPRIS SMK Negeri 1 Kota Solok.'
    ),
    'VERSION': '1.0.0',
    'SERVE_INCLUDE_SCHEMA': False,
    'SERVE_PERMISSIONS': ['rest_framework.permissions.AllowAny'],
    'SERVE_AUTHENTICATION': [],
    'COMPONENT_SPLIT_REQUEST': True,
    'ENUM_NAME_OVERRIDES': {
        'StatusAnggotaEnum': 'koperasi.models.StatusAnggotaChoices',
        'StatusKepegawaianEnum': 'koperasi.models.StatusKepegawaianChoices',
        'StatusKliringResignEnum': 'koperasi.models.StatusKliringResignChoices',
        'StatusPengajuanResignEnum': 'koperasi.models.StatusPengajuanResignChoices',
        'JenisTransaksiSimpananEnum': 'koperasi.models.JenisTransaksiSimpananChoices',
        'MetodeBayarEnum': 'koperasi.models.MetodeBayarChoices',
        'NamaAkadEnum': 'koperasi.models.NamaAkadChoices',
        'MetodeMarginEnum': 'koperasi.models.MetodeMarginChoices',
        'JenisAgunanEnum': 'koperasi.models.JenisAgunanChoices',
        'StatusPembiayaanEnum': 'koperasi.models.StatusPembiayaanChoices',
        'KeputusanEnum': [
            ('HITUNG_ULANG', 'HITUNG_ULANG'),
            ('TOLAK', 'TOLAK'),
            ('VERIFIKASI', 'VERIFIKASI'),
        ],
        'KeputusanOtorisasiEnum': 'koperasi.models.KeputusanOtorisasiChoices',
        'MetodePencairanEnum': 'koperasi.models.MetodePencairanChoices',
        'StatusBayarAngsuranEnum': 'koperasi.models.StatusBayarAngsuranChoices',
        'StatusJadwalAngsuranItemEnum': [
            ('BELUM_LUNAS', 'BELUM_LUNAS'),
            ('LUNAS', 'LUNAS'),
            ('TERLAMBAT', 'TERLAMBAT'),
            ('PRATINJAU', 'PRATINJAU'),
        ],
        'SkemaCicilanSimpananEnum': [
            ('LUNAS_AWAL', 'LUNAS_AWAL'),
            ('CICIL_2X', 'CICIL_2X'),
            ('CICIL_5X', 'CICIL_5X'),
            ('BELUM_SETOR', 'BELUM_SETOR'),
        ],
        'StatusRekapGajiEnum': 'koperasi.models.StatusRekapGajiChoices',
        'StatusPotonganGajiEnum': 'koperasi.models.StatusPotonganGajiChoices',
        'KanalNotifikasiEnum': 'koperasi.models.KanalNotifikasiChoices',
        'StatusKirimNotifikasiEnum': 'koperasi.models.StatusKirimNotifikasiChoices',
        'TabLaporanEnum': 'koperasi.api.v1.serializers.laporan_serializers.TAB_LAPORAN_CHOICES',
        'PeriodeLaporanEnum': 'koperasi.api.v1.serializers.laporan_serializers.PERIODE_LAPORAN_CHOICES',
        'TipeKuitansiEnum': 'koperasi.api.v1.serializers.laporan_serializers.TIPE_KUITANSI_CHOICES',
        'TipeKuitansiBarisEnum': 'koperasi.api.v1.serializers.laporan_serializers.TIPE_KUITANSI_BARIS_CHOICES',
        'PeranEnum': 'koperasi.models.PeranPenggunaChoices',
    },
    'TAGS': [
        {'name': 'Autentikasi', 'description': 'Login JWT, refresh cookie, logout, profil aktif, dan ganti password.'},
        {'name': 'Dashboard', 'description': 'Ringkasan dashboard pengurus dan beranda anggota.'},
        {'name': 'Anggota', 'description': 'Manajemen keanggotaan dan kliring pengunduran diri.'},
        {'name': 'Simpanan', 'description': 'Transaksi dan saldo 5 skema simpanan.'},
        {'name': 'Pembiayaan', 'description': 'Simulasi, pengajuan, agunan, persetujuan kas, dan realisasi.'},
        {'name': 'Angsuran & Rekap', 'description': 'Angsuran, rekap potong gaji tanggal 24, dan notifikasi tagihan.'},
        {'name': 'Laporan & Audit', 'description': 'Kuitansi PDF, laporan keuangan RAT, dan jejak audit sistem.'},
    ],
}
