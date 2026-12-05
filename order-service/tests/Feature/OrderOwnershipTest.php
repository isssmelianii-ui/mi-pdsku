<?php

namespace Tests\Feature;

use App\Models\Order;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OrderOwnershipTest extends TestCase
{
    use RefreshDatabase;

    public function test_customer_cannot_read_or_pay_another_users_order(): void
    {
        $order = $this->createOrderFor(1);
        $this->withHeaders([
            'X-User-Id' => '2',
            'X-User-Role' => 'customer',
        ]);

        $this->getJson("/orders/{$order->id}")
            ->assertNotFound();

        $this->patchJson("/orders/{$order->id}/pay")
            ->assertNotFound();

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'user_id' => 1,
            'status' => 'PENDING',
        ]);
    }

    public function test_customer_can_read_and_pay_their_own_order(): void
    {
        $order = $this->createOrderFor(1);
        $this->withHeaders([
            'X-User-Id' => '1',
            'X-User-Role' => 'customer',
        ]);

        $this->getJson("/orders/{$order->id}")
            ->assertOk();

        $this->patchJson("/orders/{$order->id}/pay")
            ->assertOk();

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => 'PAID',
        ]);
    }

    public function test_admin_can_access_another_users_order(): void
    {
        $order = $this->createOrderFor(1);
        $this->withHeaders([
            'X-User-Id' => '3',
            'X-User-Role' => 'admin',
        ]);

        $this->getJson("/orders/{$order->id}")
            ->assertOk();

        $this->patchJson("/orders/{$order->id}/pay")
            ->assertOk();
    }

    public function test_order_access_requires_a_valid_gateway_identity(): void
    {
        $order = $this->createOrderFor(1);

        $this->getJson("/orders/{$order->id}")
            ->assertUnauthorized();

        $this->patchJson("/orders/{$order->id}/pay")
            ->assertUnauthorized();

        $this->assertDatabaseHas('orders', [
            'id' => $order->id,
            'status' => 'PENDING',
        ]);
    }

    private function createOrderFor(int $userId): Order
    {
        return Order::create([
            'user_id' => $userId,
            'status' => 'PENDING',
            'total_amount' => 100,
        ]);
    }
}
