<?php

namespace Tests\Feature;

use App\Exceptions\InsufficientStockException;
use App\Exceptions\ProductServiceUnavailableException;
use App\Models\CartItem;
use App\Services\CartItemService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery;
use Tests\TestCase;

class CartControllerTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_rejects_cart_item_mutations_without_gateway_identity(): void
    {
        $this->putJson('/carts/items/123', [
            'quantity' => 2,
        ])->assertUnauthorized();

        $this->deleteJson('/carts/items/123')
            ->assertUnauthorized();
    }

    public function test_customer_cannot_update_or_remove_another_users_cart_item(): void
    {
        $item = CartItem::create([
            'user_id' => 1,
            'product_id' => 123,
            'quantity' => 1,
        ]);
        $headers = [
            'X-User-Id' => '2',
            'X-User-Role' => 'customer',
        ];

        $this->withHeaders($headers)
            ->putJson("/carts/items/{$item->id}", ['quantity' => 2])
            ->assertNotFound();

        $this->withHeaders($headers)
            ->deleteJson("/carts/items/{$item->id}")
            ->assertNotFound();

        $this->assertDatabaseHas('cart_items', [
            'id' => $item->id,
            'user_id' => 1,
            'quantity' => 1,
        ]);
    }

    public function test_admin_can_remove_another_users_cart_item(): void
    {
        $item = CartItem::create([
            'user_id' => 1,
            'product_id' => 123,
            'quantity' => 1,
        ]);

        $this->withHeaders([
            'X-User-Id' => '3',
            'X-User-Role' => 'admin',
        ])->deleteJson("/carts/items/{$item->id}")
            ->assertOk();

        $this->assertDatabaseMissing('cart_items', [
            'id' => $item->id,
        ]);
    }

    public function test_it_returns_bad_gateway_when_product_service_is_unavailable(): void
    {
        $cartService = Mockery::mock(CartItemService::class);
        $cartService->shouldReceive('addItem')
            ->once()
            ->with(1, 123, 1)
            ->andThrow(new ProductServiceUnavailableException('Product service unavailable.'));
        $this->app->instance(CartItemService::class, $cartService);

        $this->postJson('/carts', [
            'user_id' => 1,
            'product_id' => 123,
        ])
            ->assertStatus(502)
            ->assertJson([
                'message' => 'Product service unavailable.',
            ]);
    }

    public function test_it_returns_a_stock_limit_conflict_when_adding_more_than_available(): void
    {
        $cartService = Mockery::mock(CartItemService::class);
        $cartService->shouldReceive('addItem')
            ->once()
            ->with(1, 123, 6)
            ->andThrow(new InsufficientStockException(6, 5));
        $this->app->instance(CartItemService::class, $cartService);

        $this->postJson('/carts', [
            'user_id' => 1,
            'product_id' => 123,
            'quantity' => 6,
        ])
            ->assertStatus(409)
            ->assertJson([
                'message' => 'Stok melebihi batas. Stok tersedia 5 unit, jumlah yang diminta 6 unit.',
            ]);
    }

    public function test_it_returns_a_stock_limit_conflict_when_updating_a_cart_quantity(): void
    {
        $cartService = Mockery::mock(CartItemService::class);
        $cartService->shouldReceive('updateQuantity')
            ->once()
            ->with(123, 6, 1)
            ->andThrow(new InsufficientStockException(6, 5));
        $this->app->instance(CartItemService::class, $cartService);

        $this->withHeaders([
            'X-User-Id' => '1',
            'X-User-Role' => 'customer',
        ])->putJson('/carts/items/123', [
            'quantity' => 6,
        ])
            ->assertStatus(409)
            ->assertJson([
                'message' => 'Stok melebihi batas. Stok tersedia 5 unit, jumlah yang diminta 6 unit.',
            ]);
    }
}
