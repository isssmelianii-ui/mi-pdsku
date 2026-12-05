<?php

namespace Tests\Unit;

use App\Exceptions\CartItemNotFoundException;
use App\Exceptions\InsufficientStockException;
use App\Exceptions\ProductNotFoundException;
use App\Exceptions\ProductServiceUnavailableException;
use App\Models\CartItem;
use App\Services\CartItemService;
use App\Services\ProductService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class CartItemServiceTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_does_not_update_another_users_cart_item(): void
    {
        $item = CartItem::create([
            'user_id' => 1,
            'product_id' => 123,
            'quantity' => 1,
        ]);
        $service = new CartItemService(Mockery::mock(ProductService::class));

        try {
            $service->updateQuantity($item->id, 2, 2);
            $this->fail('A user must not update another user cart item.');
        } catch (CartItemNotFoundException) {
            $this->assertDatabaseHas('cart_items', [
                'id' => $item->id,
                'user_id' => 1,
                'quantity' => 1,
            ]);
        }
    }

    public function test_it_does_not_remove_another_users_cart_item(): void
    {
        $item = CartItem::create([
            'user_id' => 1,
            'product_id' => 123,
            'quantity' => 1,
        ]);
        $service = new CartItemService(Mockery::mock(ProductService::class));

        try {
            $service->removeItem($item->id, 2);
            $this->fail('A user must not remove another user cart item.');
        } catch (CartItemNotFoundException) {
            $this->assertDatabaseHas('cart_items', [
                'id' => $item->id,
                'user_id' => 1,
            ]);
        }
    }

    public function test_it_does_not_add_a_product_that_does_not_exist(): void
    {
        $productService = Mockery::mock(ProductService::class);
        $productService->shouldReceive('getProduct')
            ->once()
            ->with(123)
            ->andReturnNull();

        $cartService = new CartItemService($productService);

        $this->expectException(ProductNotFoundException::class);

        $cartService->addItem(1, 123, 1);
    }

    public function test_it_does_not_add_an_item_when_the_product_service_is_unavailable(): void
    {
        $productService = Mockery::mock(ProductService::class);
        $productService->shouldReceive('getProduct')
            ->once()
            ->with(123)
            ->andThrow(new ProductServiceUnavailableException('Product service unavailable.'));

        $cartService = new CartItemService($productService);

        $this->expectException(ProductServiceUnavailableException::class);

        $cartService->addItem(1, 123, 1);
    }

    public function test_it_rejects_an_add_that_would_exceed_stock_without_changing_the_cart(): void
    {
        $item = CartItem::create([
            'user_id' => 1,
            'product_id' => 123,
            'quantity' => 4,
        ]);
        $productService = Mockery::mock(ProductService::class);
        $productService->shouldReceive('getProduct')
            ->once()
            ->with(123)
            ->andReturn(['id' => 123, 'stock' => 5]);
        $cartService = new CartItemService($productService);

        try {
            $cartService->addItem(1, 123, 2);
            $this->fail('The cumulative cart quantity must not exceed stock.');
        } catch (InsufficientStockException $exception) {
            $this->assertSame(
                'Stok melebihi batas. Stok tersedia 5 unit, jumlah yang diminta 6 unit.',
                $exception->getMessage()
            );
        }

        $this->assertDatabaseHas('cart_items', [
            'id' => $item->id,
            'quantity' => 4,
        ]);
    }

    public function test_it_rejects_a_cart_quantity_update_above_stock_without_changing_the_cart(): void
    {
        $item = CartItem::create([
            'user_id' => 1,
            'product_id' => 123,
            'quantity' => 4,
        ]);
        $productService = Mockery::mock(ProductService::class);
        $productService->shouldReceive('getProduct')
            ->once()
            ->with(123)
            ->andReturn(['id' => 123, 'stock' => 5]);
        $cartService = new CartItemService($productService);

        try {
            $cartService->updateQuantity($item->id, 6, 1);
            $this->fail('A cart quantity update must not exceed stock.');
        } catch (InsufficientStockException $exception) {
            $this->assertSame(
                'Stok melebihi batas. Stok tersedia 5 unit, jumlah yang diminta 6 unit.',
                $exception->getMessage()
            );
        }

        $this->assertDatabaseHas('cart_items', [
            'id' => $item->id,
            'quantity' => 4,
        ]);
    }

    public function test_it_allows_reducing_quantity_without_contacting_the_product_service(): void
    {
        $item = CartItem::create([
            'user_id' => 1,
            'product_id' => 123,
            'quantity' => 4,
        ]);
        $productService = Mockery::mock(ProductService::class);
        $productService->shouldNotReceive('getProduct');
        $cartService = new CartItemService($productService);

        $cartService->updateQuantity($item->id, 3, 1);

        $this->assertDatabaseHas('cart_items', [
            'id' => $item->id,
            'quantity' => 3,
        ]);
    }
}
