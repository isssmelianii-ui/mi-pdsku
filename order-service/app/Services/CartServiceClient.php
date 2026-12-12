<?php

namespace App\Services;

use App\Exceptions\ServiceUnavailableException;
use Exception;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;
use Throwable;

class CartServiceClient
{
    private const RETRYABLE_STATUS = [408, 429, 502, 503, 504];

    public function getCart(int $userId): array
    {
        $url = rtrim(config('services.cart.url'), '/');

        try {
            $response = Http::timeout(1)
                ->retry(
                    1,
                    fn (int $attempt, Exception $exception): int => random_int(0, $attempt * 100),
                    fn (Throwable $exception): bool => $this->shouldRetry($exception),
                    throw: false,
                )
                ->get("{$url}/carts/{$userId}");
        } catch (ConnectionException $exception) {
            throw new ServiceUnavailableException(
                'Cart Service tidak dapat dihubungi.',
                0,
                $exception
            );
        }

        if ($response->serverError()) {
            throw new ServiceUnavailableException(
                'Cart Service mengalami gangguan.'
            );
        }

        if (! $response->successful()) {
            throw new ServiceUnavailableException(
                'Respons Cart Service tidak sesuai kontrak.'
            );
        }

        $cart = $response->json('data');

        if (
            ! is_array($cart)
            || ! isset($cart['items'])
            || ! is_array($cart['items'])
        ) {
            throw new ServiceUnavailableException(
                'Data keranjang dari Cart Service tidak valid.'
            );
        }

        return $cart;
    }

    public function clearCart(int $userId): bool
    {
        $url = rtrim(config('services.cart.url'), '/');

        try {
            $response = Http::timeout(1)
                ->delete("{$url}/carts/{$userId}");

            return $response->successful();
        } catch (ConnectionException $exception) {
            return false;
        }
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