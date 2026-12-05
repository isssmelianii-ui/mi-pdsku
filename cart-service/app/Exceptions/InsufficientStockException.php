<?php

namespace App\Exceptions;

use RuntimeException;

class InsufficientStockException extends RuntimeException
{
    public function __construct(int $requested, int $available)
    {
        parent::__construct(
            "Stok melebihi batas. Stok tersedia {$available} unit, jumlah yang diminta {$requested} unit."
        );
    }
}
