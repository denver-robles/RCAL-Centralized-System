<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ParishionerCertificate extends Model
{
    use HasFactory;

    protected $hidden = [
        'file_path',
    ];

    protected $fillable = [
        'sacramental_record_id',
        'parish_id',
        'uploaded_by_user_id',
        'parishioner_name',
        'sacrament_type',
        'certificate_number',
        'citation',
        'event_date',
        'father_name',
        'mother_name',
        'spouse_name',
        'file_path',
        'file_name',
        'file_size',
        'mime_type',
        'remarks',
        'is_shared_globally',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'event_date' => 'date:Y-m-d',
            'is_shared_globally' => 'boolean',
            'file_size' => 'integer',
        ];
    }

    public function parish(): BelongsTo
    {
        return $this->belongsTo(Parish::class, 'parish_id');
    }

    public function uploadedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by_user_id');
    }

    public function sacramentalRecord(): BelongsTo
    {
        return $this->belongsTo(SacramentalRecord::class, 'sacramental_record_id');
    }

    public function getFormattedFileSizeAttribute(): string
    {
        $bytes = (int) $this->file_size;
        if ($bytes >= 1048576) {
            return number_format($bytes / 1048576, 2).' MB';
        }
        if ($bytes >= 1024) {
            return number_format($bytes / 1024, 1).' KB';
        }

        return $bytes.' B';
    }
}
