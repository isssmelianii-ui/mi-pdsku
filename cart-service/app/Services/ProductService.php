<?php

namespace App\Services;

use App\Exceptions\ProductServiceUnavailableException;
use Exception;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Throwable;

class ProductService
{
    private const RETRYABLE_STATUS = [408, 429, 502, 503, 504];

    public function getProduct(int $productId): ?array
    {
        try {
            $response = Http::baseUrl(config('services.product.url'))
                ->timeout(1)
                ->retry(
                    2,
                    fn (int $attempt, Exception $exception): int => random_int(0, $attempt * 100),
                    fn (Throwable $exception): bool => $this->shouldRetry($exception),
                    throw: false,
                )
                ->get("/products/{$productId}");
        } catch (ConnectionException $e) {
            throw new ProductServiceUnavailableException(
                'Tidak dapat terhubung ke product-service.',
                previous: $e,
            );
        }

        if ($response->status() === 404) {
            return null;
        }

        if (! $response->successful()) {
            throw new ProductServiceUnavailableException(
                'Product-service mengembalikan respons yang tidak berhasil.',
            );
        }

        $product = $response->json('data');
        if (! is_array($product)) {
            throw new ProductServiceUnavailableException(
                'Respons product-service tidak berisi data produk yang valid.',
            );
        }

        return $product;
    }

    private function shouldRetry(Throwable $exception): bool
    {
        if ($exception instanceof ConnectionException) {
            return true;
        }

        return $exception instanceof RequestException
            && in_array($exception->response->status(), self::RETRYABLE_STATUS, true);
    }
}
