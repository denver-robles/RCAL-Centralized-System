<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Add global search sharing flags to sacramental_records
        Schema::table('sacramental_records', function (Blueprint $table) {
            $table->boolean('is_shared_globally')->default(false)->index();
            $table->timestamp('shared_at')->nullable();
            $table->foreignId('shared_by_user_id')->nullable()->constrained('users')->nullOnDelete();
        });

        // 2. Create parishioner_certificates table for centralized certificate file storage & management
        Schema::create('parishioner_certificates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('sacramental_record_id')->nullable()->constrained('sacramental_records')->nullOnDelete();
            $table->foreignId('parish_id')->constrained('parishes')->cascadeOnDelete();
            $table->foreignId('uploaded_by_user_id')->constrained('users')->cascadeOnDelete();
            $table->string('parishioner_name');
            $table->string('sacrament_type')->default('baptism');
            $table->string('certificate_number')->nullable();
            $table->string('citation')->nullable();
            $table->date('event_date')->nullable();
            $table->string('father_name')->nullable();
            $table->string('mother_name')->nullable();
            $table->string('spouse_name')->nullable();
            $table->string('file_path');
            $table->string('file_name');
            $table->unsignedBigInteger('file_size')->default(0);
            $table->string('mime_type')->default('application/pdf');
            $table->text('remarks')->nullable();
            $table->boolean('is_shared_globally')->default(false)->index();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('parishioner_certificates');

        Schema::table('sacramental_records', function (Blueprint $table) {
            $table->dropForeign(['shared_by_user_id']);
            $table->dropColumn(['is_shared_globally', 'shared_at', 'shared_by_user_id']);
        });
    }
};
