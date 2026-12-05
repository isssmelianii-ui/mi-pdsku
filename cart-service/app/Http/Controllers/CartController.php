<?php

namespace App\Http\Controllers;

use App\Exceptions\CartItemNotFoundException;
use App\Exceptions\InsufficientStockException;
use App\Exceptions\ProductNotFoundException;
use App\Exceptions\ProductServiceUnavailableException;
use App\Http\Requests\AddCartItemRequest;
use App\Http\Requests\UpdateCartItemRequest;
use App\Services\CartItemService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Throwable;

class CartController extends Controller
{
    public function __construct(private CartItemService $cartService) {}

    // GET /carts/{userId}
    public function show(int $userId): JsonResponse
    {
        try {
            return response()->json([
                'message' => 'Berhasil mengambil keranjang',
                'data' => $this->cartService->getCart($userId),
            ]);
        } catch (Throwable $e) {
            return $this->errorResponse($e, 'mengambil keranjang');
        }
    }

    // POST /carts
    public function store(AddCartItemRequest $request): JsonResponse
    {
        try {
            $data = $request->validated();

            $item = $this->cartService->addItem(
                $data['user_id'],
                $data['product_id'],
                $data['quantity'] ?? 1
            );

            return response()->json([
                'message' => 'Item berhasil ditambahkan ke keranjang',
                'data' => $item,
            ], $item->wasRecentlyCreated ? 201 : 200);

        } catch (ProductNotFoundException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 404);

        } catch (ProductServiceUnavailableException $e) {
            Log::warning('Product-service tidak tersedia saat menambahkan item', [
                'error' => $e->getMessage(),
                'cause' => $e->getPrevious()?->getMessage(),
            ]);

            return response()->json([
                'message' => $e->getMessage(),
            ], 502);

        } catch (InsufficientStockException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 409);

        } catch (Throwable $e) {
            return $this->errorResponse($e, 'menambahkan item');
        }
    }

    // PUT /carts/items/{id}
    public function update(UpdateCartItemRequest $request, int $id): JsonResponse
    {
        $identity = $this->forwardedIdentity($request);
        if ($identity === null) {
            return $this->unauthenticatedResponse();
        }

        try {
            $item = $this->cartService->updateQuantity(
                $id,
                $request->validated()['quantity'],
                $identity['role'] === 'admin' ? null : $identity['id']
            );

            return response()->json([
                'message' => 'Jumlah item berhasil diperbarui',
                'data' => $item,
            ]);

        } catch (CartItemNotFoundException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 404);

        } catch (ProductNotFoundException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 404);

        } catch (ProductServiceUnavailableException $e) {
            Log::warning('Product-service tidak tersedia saat memperbarui item', [
                'error' => $e->getMessage(),
                'cause' => $e->getPrevious()?->getMessage(),
            ]);

            return response()->json([
                'message' => $e->getMessage(),
            ], 502);

        } catch (InsufficientStockException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 409);

        } catch (Throwable $e) {
            return $this->errorResponse($e, 'memperbarui item');
        }
    }

    // DELETE /carts/items/{id}
    public function destroy(Request $request, int $id): JsonResponse
    {
        $identity = $this->forwardedIdentity($request);
        if ($identity === null) {
            return $this->unauthenticatedResponse();
        }

        try {
            $this->cartService->removeItem(
                $id,
                $identity['role'] === 'admin' ? null : $identity['id']
            );

            return response()->json([
                'message' => 'Item berhasil dihapus dari keranjang',
            ]);

        } catch (CartItemNotFoundException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 404);

        } catch (Throwable $e) {
            return $this->errorResponse($e, 'menghapus item');
        }
    }

    // DELETE /carts/{userId}
    public function clear(int $userId): JsonResponse
    {
        try {
            return response()->json([
                'message' => 'Keranjang berhasil dikosongkan',
                'data' => [
                    'deleted_items' => $this->cartService->clearCart($userId),
                ],
            ]);

        } catch (Throwable $e) {
            return $this->errorResponse($e, 'mengosongkan keranjang');
        }
    }

    // Menangani error tak terduga (500)
    private function errorResponse(Throwable $e, string $action): JsonResponse
    {
        Log::error("Gagal {$action}", [
            'error' => $e->getMessage(),
            'file' => $e->getFile(),
            'line' => $e->getLine(),
            'cause' => $e->getPrevious()?->getMessage(),
        ]);

        $body = [
            'message' => "Gagal {$action}",
        ];

        if (config('app.debug')) {
            $body['error'] = $e->getMessage();
            $body['location'] = $e->getFile().':'.$e->getLine();
        }

        return response()->json($body, 500);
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
