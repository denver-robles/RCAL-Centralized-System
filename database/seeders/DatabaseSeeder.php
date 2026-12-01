<?php

namespace Database\Seeders;

use App\Enums\RoleEnum;
use App\Models\Parish;
use App\Models\User;
use App\Models\Vicariate;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database with the original system accounts and parishes.
     */
    public function run(): void
    {
        // 1. Vicariates
        $vicariate1 = Vicariate::firstOrCreate(
            ['name' => 'Vicariate I - St. Francis Xavier'],
            ['description' => 'Metropolitan Cathedral Jurisdiction']
        );

        $vicariate2 = Vicariate::firstOrCreate(
            ['name' => 'Vicariate II - St. John the Evangelist'],
            ['description' => 'Eastern Archdiocesan Parishes']
        );

        // 2. Original Parishes
        $cathedral = Parish::firstOrCreate(
            ['name' => 'St. Sebastian Cathedral'],
            [
                'vicariate_id' => $vicariate1->id,
                'patron_saint' => 'Saint Sebastian',
                'address' => 'C.M. Recto Avenue, Lipa City',
                'city_municipality' => 'Lipa City',
                'phone' => '7562572',
                'is_active' => true,
            ]
        );

        $assumption = Parish::firstOrCreate(
            ['name' => 'Our Lady of the Assumption Parish'],
            [
                'vicariate_id' => $vicariate1->id,
                'address' => 'Lipa City',
                'city_municipality' => 'Lipa City',
                'phone' => '7562111',
                'is_active' => true,
            ]
        );

        $sanCarlos = Parish::firstOrCreate(
            ['name' => 'San Carlos Borromeo Parish'],
            [
                'vicariate_id' => $vicariate2->id,
                'address' => 'Tanauan City',
                'city_municipality' => 'Tanauan City',
                'phone' => '7781234',
                'is_active' => true,
            ]
        );

        // 3. System Accounts
        // Admin (Chancery Administrator)
        $envAdminPw = env('ADMIN_PASSWORD');
        $hasCustomAdminPw = ! empty($envAdminPw);
        $adminPassword = $hasCustomAdminPw ? $envAdminPw : 'adminpw';

        User::firstOrCreate(
            ['username' => 'admin'],
            [
                'email' => env('ADMIN_EMAIL', 'chancery@rcal.local'),
                'display_name' => 'Chancery Administrator',
                'role' => RoleEnum::ADMIN,
                'password' => Hash::make($adminPassword),
                'must_change_password' => ! $hasCustomAdminPw, // Force password change on first login if default
                'home_parish_id' => null,
                'phone' => '7562572',
                'is_active' => true,
            ]
        );

        // 4. Demo Parish Accounts (Local & Testing Environments Only)
        if (app()->environment('local', 'testing')) {
            $demoStaffPassword = env('DEMO_PARISH_PASSWORD', 'parishpw');

            // Parish 1 Staff
            User::firstOrCreate(
                ['username' => 'parish1'],
                [
                    'email' => 'parish1@example.ph',
                    'display_name' => 'St. Sebastian Cathedral Secretary',
                    'role' => RoleEnum::PARISH_STAFF,
                    'password' => Hash::make($demoStaffPassword),
                    'must_change_password' => false,
                    'home_parish_id' => $cathedral->id,
                    'phone' => '7562572',
                    'is_active' => true,
                ]
            );

            // Parish 2 Staff
            User::firstOrCreate(
                ['username' => 'parish2'],
                [
                    'email' => 'parish2@example.ph',
                    'display_name' => 'Our Lady of the Assumption Parish Secretary',
                    'role' => RoleEnum::PARISH_STAFF,
                    'password' => Hash::make($demoStaffPassword),
                    'must_change_password' => false,
                    'home_parish_id' => $assumption->id,
                    'phone' => '7562111',
                    'is_active' => true,
                ]
            );

            // Parish 3 Staff
            User::firstOrCreate(
                ['username' => 'parish3'],
                [
                    'email' => 'parish3@example.ph',
                    'display_name' => 'San Carlos Borromeo Parish Secretary',
                    'role' => RoleEnum::PARISH_STAFF,
                    'password' => Hash::make($demoStaffPassword),
                    'must_change_password' => false,
                    'home_parish_id' => $sanCarlos->id,
                    'phone' => '7781234',
                    'is_active' => true,
                ]
            );

            // Parishioner Self-Service Demo
            User::firstOrCreate(
                ['username' => 'juan@example.ph'],
                [
                    'email' => 'juan@example.ph',
                    'display_name' => 'Juan Dela Cruz',
                    'role' => RoleEnum::PARISHIONER,
                    'password' => Hash::make($demoStaffPassword),
                    'must_change_password' => false,
                    'home_parish_id' => $cathedral->id,
                    'phone' => '7562572',
                    'is_active' => true,
                ]
            );

            if (app()->environment('local')) {
                $this->call([
                    ChartOfAccountSeeder::class,
                    AnalyticsDemoSeeder::class,
                    Parish2DemoSeeder::class,
                ]);
            }
        }
    }
}
