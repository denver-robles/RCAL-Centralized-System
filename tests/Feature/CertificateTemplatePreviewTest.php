<?php

namespace Tests\Feature;

use App\Enums\RoleEnum;
use App\Models\CertificateTemplate;
use App\Models\Parish;
use App\Models\User;
use App\Models\Vicariate;
use App\Services\CarboneCertificateService;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Mockery;
use Tests\TestCase;

class CertificateTemplatePreviewTest extends TestCase
{
    protected Parish $parish;

    protected User $staff;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');

        $vicariate = Vicariate::create(['name' => 'Central Vicariate']);
        $this->parish = Parish::create(['name' => 'St. Sebastian Cathedral', 'vicariate_id' => $vicariate->id, 'is_active' => true]);
        Storage::put('templates/default_baptism.docx', 'fake template content');
        CertificateTemplate::create([
            'name' => 'Default Baptism Template',
            'sacrament_type' => 'baptism',
            'filename' => 'default_baptism.docx',
            'parish_id' => $this->parish->id,
            'paper_size' => 'short',
            'placeholders' => ['recipient_name'],
        ]);

        $this->staff = User::create([
            'username' => 'staff_preview_test',
            'email' => 'preview_test@rcal.ph',
            'role' => RoleEnum::PARISH_STAFF,
            'home_parish_id' => $this->parish->id,
            'password' => Hash::make('password'),
            'is_active' => true,
        ]);
    }

    public function test_staff_can_view_certificate_preview_page(): void
    {
        $response = $this->actingAs($this->staff)->get('/certificate-templates/preview');

        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('CertificateTemplates/Preview')
            ->has('selectedSacrament')
            ->has('populatedData')
            ->where('selectedSacrament', 'baptism')
        );
    }

    public function test_preview_pdf_streams_pdf_on_success(): void
    {
        $mockCarbone = Mockery::mock(CarboneCertificateService::class);
        $mockCarbone->shouldReceive('render')
            ->once()
            ->with(Mockery::type('string'), Mockery::type('array'), 'pdf')
            ->andReturn("%PDF-1.4\n%Fake PDF content for test");

        $this->app->instance(CarboneCertificateService::class, $mockCarbone);

        $response = $this->actingAs($this->staff)
            ->post('/certificate-templates/preview-pdf', [
                'sacrament_type' => 'baptism',
                'overrides' => [
                    'recipient_name' => 'TEST CANDIDATE',
                ],
            ]);

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_preview_pdf_returns_json_error_on_carbone_failure(): void
    {
        $mockCarbone = Mockery::mock(CarboneCertificateService::class);
        $mockCarbone->shouldReceive('render')
            ->once()
            ->andThrow(new \RuntimeException('Carbone API unreachable'));

        $this->app->instance(CarboneCertificateService::class, $mockCarbone);

        $response = $this->actingAs($this->staff)
            ->postJson('/certificate-templates/preview-pdf', [
                'sacrament_type' => 'baptism',
            ]);

        $response->assertStatus(500);
        $response->assertJson([
            'error' => 'Carbone PDF generation failed: Carbone API unreachable',
        ]);
    }

    public function test_search_records_returns_matching_sacramental_records(): void
    {
        $response = $this->actingAs($this->staff)
            ->getJson('/certificate-templates/search-records?sacrament_type=baptism&q=Test');

        $response->assertStatus(200);
        $response->assertJsonStructure([
            'records',
        ]);
    }

    public function test_baptism_preview_uses_uploaded_docx_template(): void
    {
        Storage::fake('local');
        $fakeFilename = 'custom_baptism_template.docx';
        Storage::put('templates/'.$fakeFilename, 'fake docx content');

        $template = CertificateTemplate::create([
            'name' => 'Custom Baptism Template',
            'sacrament_type' => 'baptism',
            'filename' => $fakeFilename,
            'parish_id' => $this->parish->id,
            'paper_size' => 'short',
            'placeholders' => ['recipient_name'],
        ]);

        $mockCarbone = Mockery::mock(CarboneCertificateService::class);
        $mockCarbone->shouldReceive('render')
            ->once()
            ->with(Storage::path('templates/'.$fakeFilename), Mockery::type('array'), 'pdf')
            ->andReturn("%PDF-1.4\n%Rendered Baptism Template");

        $this->app->instance(CarboneCertificateService::class, $mockCarbone);

        $response = $this->actingAs($this->staff)
            ->post('/certificate-templates/preview-pdf', [
                'sacrament_type' => 'baptism',
                'template_id' => $template->id,
            ]);

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/pdf');
    }

    public function test_confirmation_preview_uses_uploaded_docx_template(): void
    {
        Storage::fake('local');
        $fakeFilename = 'custom_confirmation_template.docx';
        Storage::put('templates/'.$fakeFilename, 'fake docx content');

        $template = CertificateTemplate::create([
            'name' => 'Custom Confirmation Template',
            'sacrament_type' => 'confirmation',
            'filename' => $fakeFilename,
            'parish_id' => $this->parish->id,
            'paper_size' => 'short',
            'placeholders' => ['recipient_name'],
        ]);

        $mockCarbone = Mockery::mock(CarboneCertificateService::class);
        $mockCarbone->shouldReceive('render')
            ->once()
            ->with(Storage::path('templates/'.$fakeFilename), Mockery::type('array'), 'pdf')
            ->andReturn("%PDF-1.4\n%Rendered Confirmation Template");

        $this->app->instance(CarboneCertificateService::class, $mockCarbone);

        $response = $this->actingAs($this->staff)
            ->post('/certificate-templates/preview-pdf', [
                'sacrament_type' => 'confirmation',
                'template_id' => $template->id,
            ]);

        $response->assertStatus(200);
        $response->assertHeader('Content-Type', 'application/pdf');
    }
}
