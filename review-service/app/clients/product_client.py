import os
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry
from app.exceptions import ExternalServiceError, NotFoundError


class ProductClient:
    @staticmethod
    def _build_session() -> requests.Session:
        retry_strategy = Retry(
            total=1,
            backoff_factor=0.1,
            backoff_jitter=0.1,
            status_forcelist=[408, 429, 502, 503, 504],
            allowed_methods=["GET"],
            respect_retry_after_header=True,
            raise_on_status=False,
        )
        adapter = HTTPAdapter(max_retries=retry_strategy)
        session = requests.Session()
        session.mount("http://", adapter)
        session.mount("https://", adapter)
        return session

    @staticmethod
    def check_product_exists(product_id):
        product_service_url = os.getenv("PRODUCT_SERVICE_URL", "http://localhost:3000")
        url = f"{product_service_url}/products/{product_id}"

        session = ProductClient._build_session()
        try:
            response = session.get(url, timeout=1)

            if response.status_code == 404:
                raise NotFoundError(f"Produk dengan ID {product_id} tidak ditemukan di product-service.")
            if response.status_code != 200:
                raise ExternalServiceError("Gagal memvalidasi produk ke layanan eksternal.")

            try:
                payload = response.json()
            except ValueError as exc:
                raise ExternalServiceError("Product-service mengembalikan JSON yang tidak valid.") from exc

            if not isinstance(payload, dict) or not isinstance(payload.get("data"), dict):
                raise ExternalServiceError("Respons product-service tidak berisi data produk yang valid.")
            return payload
        except requests.exceptions.RequestException as exc:
            raise ExternalServiceError("Tidak dapat terhubung ke product-service.") from exc
        finally:
            session.close()
