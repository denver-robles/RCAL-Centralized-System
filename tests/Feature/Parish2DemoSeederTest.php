<?php

namespace Tests\Feature;

use App\Models\CertificateRequest;
use App\Models\DocumentRequest;
use App\Models\Parish;
use App\Models\SacramentalRecord;
use App\Models\SacramentSchedule;
use App\Models\Transaction;
use App\Models\User;
use Database\Seeders\ChartOfAccountSeeder;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\Parish2DemoSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class Parish2DemoSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_parish2_demo_seeder_populates_idempotent_demo_data(): void
    {
        $this->seed(DatabaseSeeder::class);
        $this->seed(ChartOfAccountSeeder::class);
        $this->seed(Parish2DemoSeeder::class);

        // Run a second time to verify idempotency
        $this->seed(Parish2DemoSeeder::class);

        $parish2 = User::where('username', 'parish2')->first();
        $this->assertNotNull($parish2);

        $parish = Parish::find($parish2->home_parish_id);
        $this->assertNotNull($parish);
        $this->assertSame('Our Lady of the Assumption Parish', $parish->name);

        $this->assertSame(
            5,
            SacramentalRecord::where('originating_parish_id', $parish->id)
                ->where('book_number', 12)
                ->count()
        );

        $this->assertSame(
            5,
            SacramentSchedule::where('parish_id', $parish->id)->count()
        );

        $this->assertSame(
            5,
            CertificateRequest::where('certificate_number', 'like', 'CERT-P2-2026-%')->count()
        );

        $this->assertSame(
            5,
            DocumentRequest::where('targeted_parish_id', $parish->id)
                ->where('tracking_code', 'like', 'DOC-P2-2026-%')
                ->count()
        );

        $this->assertSame(
            3,
            Transaction::where('parish_id', $parish->id)
                ->where('reference_no', 'like', 'OR-P2-2026-%')
                ->count()
        );

        $this->assertSame(
            3,
            Transaction::where('parish_id', $parish->id)
                ->where('reference_no', 'like', 'CV-P2-2026-%')
                ->count()
        );
    }
}
