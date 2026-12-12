<?php

namespace App\Services;

use App\Exceptions\ServiceUnavailableException;
use Exception;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Throwable;

class ProductServiceClient
{
    private const RETRYABLE_STATUS = [408, 429, 502, 503, 504];

    public function getProduct(int $productId): ?array
    {
        $url = rtrim(config('services.product.url'), '/');

        try {
            $response = Http::timeout(1)
                ->retry(
                    1,
                    fn (int $attempt, Exception $exception): int => random_int(0, $attempt * 100),
                    fn (Throwable $exception): bool => $this->shouldRetry($exception),
                    throw: false,
                )
                ->get("{$url}/products/{$productId}");
        } catch (ConnectionException $exception) {
            throw new ServiceUnavailableException(
                'Product Service tidak dapat dihubungi.',
                0,
                $exception
            );
        }

        if ($response->status() === 404) {
            return null;
        }

        if ($response->serverError()) {
            throw new ServiceUnavailableException(
                'Product Service mengalami gangguan.'
            );
        }

        if (! $response->successful()) {
            throw new ServiceUnavailableException(
                'Respons Product Service tidak sesuai kontrak.'
            );
        }

        $product = $response->json('data');

        if (
            ! is_array($product)
            || ! isset(
                $product['id'],
                $product['name'],
                $product['price'],
                $product['stock']
            )
        ) {
            throw new ServiceUnavailableException(
                'Data produk dari Product Service tidak valid.'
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