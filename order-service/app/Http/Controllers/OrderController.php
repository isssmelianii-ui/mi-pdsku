<?php

namespace App\Http\Controllers;

use App\Exceptions\OrderBusinessException;
use App\Exceptions\ServiceUnavailableException;
use App\Http\Requests\StoreOrderRequest;
use App\Models\Order;
use App\Services\OrderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class OrderController extends Controller
{
    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'order-service',
        ], 200);
    }

    public function store(
        StoreOrderRequest $request,
        OrderService $orderService
    ): JsonResponse {
        $userId = (int) $request->validated()['user_id'];

        try {
            $order = $orderService->createOrder($userId);

            $orderService->clearCartAfterOrder(
                $userId,
                (int) $order->id
            );

            return response()->json([
                'message' => 'Pesanan berhasil dibuat.',
                'data' => $order,
            ], 201);
        } catch (OrderBusinessException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], $exception->statusCode);
        } catch (ServiceUnavailableException $exception) {
            Log::error(
                'Order Service gagal mengakses service lain.',
                [
                    'user_id' => $userId,
                    'error' => $exception->getMessage(),
                ]
            );

            return response()->json([
                'message' => 'Service terkait sedang tidak tersedia.',
                ...(
                    config('app.debug')
                        ? ['error' => $exception->getMessage()]
                        : []
                ),
            ], 503);
        } catch (Throwable $exception) {
            Log::error('Gagal membuat pesanan.', [
                'user_id' => $userId,
                'error' => $exception->getMessage(),
            ]);

            return response()->json([
                'message' => 'Terjadi kesalahan saat membuat pesanan.',
                ...(
                    config('app.debug')
                        ? ['error' => $exception->getMessage()]
                        : []
                ),
            ], 500);
        }
    }

    public function show(
        Request $request,
        string $id,
        OrderService $orderService
    ): JsonResponse {
        $identity = $this->forwardedIdentity($request);
        if ($identity === null) {
            return $this->unauthenticatedResponse();
        }

        if (! ctype_digit($id) || (int) $id < 1) {
            return response()->json([
                'message' => 'Pesanan tidak ditemukan.',
            ], 404);
        }

        $ownerId = $identity['role'] === 'admin' ? null : $identity['id'];
        $order = $orderService->getOrder((int) $id, $ownerId);

        if (! $order) {
            return response()->json([
                'message' => 'Pesanan tidak ditemukan.',
            ], 404);
        }

        return response()->json([
            'message' => 'Detail pesanan berhasil diambil.',
            'data' => $order,
        ], 200);
    }

    public function userOrders(
        string $userId,
        Request $request,
        OrderService $orderService
    ): JsonResponse {
        if (! ctype_digit($userId) || (int) $userId < 1) {
            return response()->json([
                'message' => 'User tidak valid.',
            ], 404);
        }

        $status = $request->query('status');

        if (
            $status !== null
            && ! in_array($status, ['PENDING', 'PAID'], true)
        ) {
            return response()->json([
                'message' => 'Status harus PENDING atau PAID.',
                'errors' => [
                    'status' => [
                        'Status yang dipilih tidak valid.',
                    ],
                ],
            ], 422);
        }

        $orders = $orderService->getUserOrders(
            (int) $userId,
            $status
        );

        return response()->json([
            'message' => 'Daftar pesanan berhasil diambil.',
            'data' => $orders,
        ], 200);
    }

    public function pay(
        Request $request,
        string $id,
        OrderService $orderService
    ): JsonResponse {
        $identity = $this->forwardedIdentity($request);
        if ($identity === null) {
            return $this->unauthenticatedResponse();
        }

        if (! ctype_digit($id) || (int) $id < 1) {
            return response()->json([
                'message' => 'Pesanan tidak ditemukan.',
            ], 404);
        }

        try {
            $ownerId = $identity['role'] === 'admin' ? null : $identity['id'];
            $order = $orderService->payOrder((int) $id, $ownerId);

            return response()->json([
                'message' => 'Pembayaran pesanan berhasil.',
                'data' => $order,
            ], 200);
        } catch (OrderBusinessException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
            ], $exception->statusCode);
        } catch (Throwable $exception) {
            Log::error(
                'Gagal memproses pembayaran pesanan.',
                [
                    'order_id' => (int) $id,
                    'error' => $exception->getMessage(),
                ]
            );

            return response()->json([
                'message' => 'Terjadi kesalahan saat memproses pembayaran.',
                ...(
                    config('app.debug')
                        ? ['error' => $exception->getMessage()]
                        : []
                ),
            ], 500);
        }
    }

    /**
     * @return array{id: int, role: 'customer'|'admin'}|null
     */
    private function forwardedIdentity(Request $request): ?array
    {
        $id = $request->header('X-User-Id');
        $role = $request->header('X-User-Role');

        if (
            ! is_string($id)
            || ! ctype_digit($id)
            || (int) $id < 1
            || ! in_array($role, ['customer', 'admin'], true)
        ) {
            return null;
        }

        return [
            'id' => (int) $id,
            'role' => $role,
        ];
    }

    private function unauthenticatedResponse(): JsonResponse
    {
        return response()->json([
            'message' => 'Identitas pengguna tidak valid.',
        ], 401);
    }
}