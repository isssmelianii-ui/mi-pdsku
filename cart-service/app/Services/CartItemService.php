<?php

namespace App\Services;

use App\Exceptions\CartItemNotFoundException;
use App\Exceptions\InsufficientStockException;
use App\Exceptions\ProductNotFoundException;
use App\Exceptions\ProductServiceUnavailableException;
use App\Models\CartItem;

class CartItemService
{
    public function __construct(private ProductService $productService) {}

    // ambil data keranjang
    public function getCart(int $userId)
    {
        $items = CartItem::forUser($userId)->get();

        return [
            'user_id' => $userId,
            'items' => $items,
            'total_quantity' => $items->sum('quantity'),
        ];
    }

    // tambah item ke keranjang
    public function addItem(int $userId, int $productId, int $quantity): CartItem
    {
        $product = $this->productService->getProduct($productId);
        if (! $product) {
            throw new ProductNotFoundException($productId);
        }

        $availableStock = $this->availableStock($product);
        $item = CartItem::firstOrNew([
            'user_id' => $userId,
            'product_id' => $productId,
        ]);

        $requestedQuantity = ($item->exists ? $item->quantity : 0) + $quantity;
        if ($requestedQuantity > $availableStock) {
            throw new InsufficientStockException($requestedQuantity, $availableStock);
        }

        $item->quantity = $requestedQuantity;

        $item->save();

        return $item;
    }

    // update keranjang
    public function updateQuantity(int $id, int $quantity, ?int $ownerId): CartItem
    {
        $query = CartItem::query()->whereKey($id);
        if ($ownerId !== null) {
            $query->where('user_id', $ownerId);
        }

        $item = $query->first();
        if (! $item) {
            throw new CartItemNotFoundException($id);
        }

        if ($quantity > $item->quantity) {
            $product = $this->productService->getProduct($item->product_id);
            if (! $product) {
                throw new ProductNotFoundException($item->product_id);
            }

            $availableStock = $this->availableStock($product);
            if ($quantity > $availableStock) {
                throw new InsufficientStockException($quantity, $availableStock);
            }
        }

        $item->update([
            'quantity' => $quantity,
        ]);

        return $item;
    }

    public function removeItem(int $id, ?int $ownerId): void
    {
        $query = CartItem::query()->whereKey($id);
        if ($ownerId !== null) {
            $query->where('user_id', $ownerId);
        }

        if ($query->delete() === 0) {
            throw new CartItemNotFoundException($id);
        }
    }

    public function clearCart(int $userId)
    {
        return CartItem::where('user_id', $userId)->delete();
    }

    private function availableStock(array $product): int
    {
        $stock = filter_var($product['stock'] ?? null, FILTER_VALIDATE_INT);
        if ($stock === false || $stock < 0) {
            throw new ProductServiceUnavailableException(
                'Product-service tidak mengirim jumlah stok yang valid.',
            );
        }

        return $stock;
    }
}
