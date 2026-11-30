<?php

namespace App\Services;

use App\Enums\AuditActionEnum;
use App\Enums\DocumentRequestStatusEnum;
use App\Enums\RequestStatusEnum;
use App\Enums\SacramentTypeEnum;
use App\Mail\CertificateReadyForPickupMail;
use App\Models\CertificateRequest;
use App\Models\DocumentRequest;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class DocumentWorkflowService
{
    /**
     * Generates the next sequential certificate number in the RCAL-YYYY-NNNN series.
     */
    public function generateCertificateNumber(): string
    {
        $year = date('Y');
        $prefix = "RCAL-{$year}-";

        $highest = CertificateRequest::where('certificate_number', 'like', "{$prefix}%")
            ->orderByDesc('certificate_number')
            ->value('certificate_number');

        $sequence = 1;
        if ($highest) {
            $parts = explode('-', $highest);
            $lastNum = (int) end($parts);
            $sequence = $lastNum + 1;
        }

        return sprintf('%s%04d', $prefix, $sequence);
    }

    /**
     * Generates a tamper-evident cryptographic verification token.
     */
    public function generateVerificationToken(string $certificateNumber, int $recordId): string
    {
        $payload = "RCAL-PIMS:{$certificateNumber}:{$recordId}:".microtime(true);

        return hash_hmac('sha256', $payload, config('app.key'));
    }

    /**
     * Transition a certificate request with state machine guards.
     */
    public function transitionCertificate(
        CertificateRequest $request,
        RequestStatusEnum $targetStatus,
        User $actor,
        ?string $reason = null
    ): CertificateRequest {
        if (! $request->status->canTransitionTo($targetStatus)) {
            throw ValidationException::withMessages([
                'status' => "Cannot transition request from '{$request->status->label()}' to '{$targetStatus->label()}'.",
            ]);
        }

        if ($targetStatus === RequestStatusEnum::REJECTED && empty(trim((string) $reason))) {
            throw ValidationException::withMessages([
                'reason' => 'A rejection reason is strictly required.',
            ]);
        }

        return DB::transaction(function () use ($request, $targetStatus, $actor, $reason) {
            $oldStatus = $request->status;
            $now = now();

            $request->status = $targetStatus;

            match ($targetStatus) {
                RequestStatusEnum::VERIFIED => [
                    $request->verified_by_user_id = $actor->id,
                    $request->verified_at = $now,
                ],
                RequestStatusEnum::APPROVED => [
                    $request->approved_by_user_id = $actor->id,
                    $request->approved_at = $now,
                ],
                RequestStatusEnum::ISSUED => [
                    $request->issued_by_user_id = $actor->id,
                    $request->issued_at = $now,
                    $request->certificate_number = $request->certificate_number ?: $this->generateCertificateNumber(),
                    $request->verification_token = $this->generateVerificationToken($request->certificate_number, $request->record_id),
                ],
                RequestStatusEnum::REJECTED => [
                    $request->rejected_by_user_id = $actor->id,
                    $request->rejected_at = $now,
                    $request->rejection_reason = $reason,
                ],
                RequestStatusEnum::CANCELLED => [
                    $request->rejected_by_user_id = $actor->id,
                    $request->rejected_at = $now,
                    $request->rejection_reason = $reason ?: 'Cancelled by requester',
                ],
                default => null,
            };

            $request->save();

            // Synchronize linked DocumentRequest if present
            if ($request->linkedDocumentRequest) {
                $doc = $request->linkedDocumentRequest;
                if ($targetStatus === RequestStatusEnum::VERIFIED) {
                    $doc->update(['status' => DocumentRequestStatusEnum::UNDER_REVIEW]);
                } elseif ($targetStatus === RequestStatusEnum::APPROVED || $targetStatus === RequestStatusEnum::PROCESSING) {
                    $doc->update(['status' => DocumentRequestStatusEnum::PROCESSING]);
                } elseif ($targetStatus === RequestStatusEnum::READY) {
                    $doc->update(['status' => DocumentRequestStatusEnum::READY]);

                    // Phase 4: Dispatch pickup alert to parishioner
                    $doc->loadMissing(['parishioner', 'targetedParish']);
                    $recipientEmail = $doc->parishioner?->email;
                    if ($recipientEmail) {
                        try {
                            Mail::to($recipientEmail)->queue(new CertificateReadyForPickupMail($doc));
                        } catch (\Throwable $e) {
                            Log::warning('Could not dispatch CertificateReadyForPickupMail: '.$e->getMessage());
                        }
                    }
                } elseif ($targetStatus === RequestStatusEnum::ISSUED) {
                    $doc->update(['status' => DocumentRequestStatusEnum::COMPLETED, 'issued_at' => $now]);
                } elseif ($targetStatus === RequestStatusEnum::REJECTED) {
                    $doc->update(['status' => DocumentRequestStatusEnum::REJECTED, 'rejection_reason' => $reason]);
                } elseif ($targetStatus === RequestStatusEnum::CANCELLED) {
                    $doc->update(['status' => DocumentRequestStatusEnum::CANCELLED, 'cancellation_reason' => $reason]);
                }
            }

            AuditService::record(
                AuditActionEnum::STATUS_CHANGE,
                $request,
                ['status' => $oldStatus->value],
                ['status' => $targetStatus->value],
                $reason ?: "Moved to {$targetStatus->label()}",
                $actor
            );

            return $request;
        });
    }

    /**
     * File a public portal claim for a church document.
     * Enforces at most 1 open request per certificate/person at a time.
     */
    public function fileDocumentRequest(array $data, User $parishioner): DocumentRequest
    {
        $sacramentType = strtolower(trim((string) $data['sacrament_type']));
        $normalizedName = strtolower((string) preg_replace('/\s+/', ' ', trim((string) ($data['name_on_record'] ?? ''))));
        $dob = ! empty($data['date_of_birth']) ? date('Y-m-d', strtotime((string) $data['date_of_birth'])) : null;

        $existingDoc = DocumentRequest::query()
            ->where('parishioner_id', $parishioner->id)
            ->where('sacrament_type', $sacramentType)
            ->whereIn('status', DocumentRequestStatusEnum::openValues())
            ->get()
            ->first(function (DocumentRequest $doc) use ($normalizedName, $dob): bool {
                $docName = strtolower((string) preg_replace('/\s+/', ' ', trim((string) $doc->name_on_record)));
                $docDob = $doc->date_of_birth?->toDateString();

                return $docName === $normalizedName && ($dob === null || $docDob === null || $docDob === $dob);
            });

        if ($existingDoc) {
            throw ValidationException::withMessages([
                'duplicate' => "You already requested this certificate (Tracking Code: {$existingDoc->tracking_code}). Only 1 open request is allowed at a time until your existing request is closed.",
                'sacrament_type' => "You already have an open {$sacramentType} certificate request ({$existingDoc->tracking_code}).",
            ]);
        }

        $existingCert = CertificateRequest::query()
            ->with('record.person')
            ->where('requester_user_id', $parishioner->id)
            ->whereIn('status', RequestStatusEnum::openValues())
            ->get()
            ->first(function (CertificateRequest $cert) use ($sacramentType, $normalizedName): bool {
                $recordType = $cert->record?->sacrament_type instanceof SacramentTypeEnum
                    ? $cert->record->sacrament_type->value
                    : strtolower((string) $cert->record?->sacrament_type);
                $personName = strtolower((string) preg_replace('/\s+/', ' ', trim((string) ($cert->record?->person?->full_name ?: $cert->requester_name))));

                return $recordType === $sacramentType && $personName === $normalizedName;
            });

        if ($existingCert) {
            throw ValidationException::withMessages([
                'duplicate' => "You already requested this certificate (Order #{$existingCert->id}). Only 1 open request is allowed at a time until your existing request is closed.",
                'sacrament_type' => "You already have an open {$sacramentType} certificate order (#{$existingCert->id}).",
            ]);
        }

        $trackingCode = 'RCAL-REQ-'.strtoupper(Str::random(16));

        return DB::transaction(function () use ($data, $parishioner, $trackingCode) {
            $doc = DocumentRequest::create([
                'tracking_code' => $trackingCode,
                'parishioner_id' => $parishioner->id,
                'targeted_parish_id' => $data['targeted_parish_id'] ?? null,
                'sacrament_type' => $data['sacrament_type'],
                'name_on_record' => $data['name_on_record'],
                'date_of_birth' => $data['date_of_birth'],
                'father_name' => $data['father_name'] ?? null,
                'mother_name' => $data['mother_name'] ?? null,
                'date_of_sacrament' => $data['date_of_sacrament'] ?? null,
                'place_of_sacrament' => $data['place_of_sacrament'] ?? null,
                'parents_or_spouse' => $data['parents_or_spouse'] ?? null,
                'relationship_to_owner' => $data['relationship_to_owner'] ?? 'Self',
                'purpose' => $data['purpose'] ?? null,
                'status' => DocumentRequestStatusEnum::SUBMITTED,
                'consent_given_at' => now(),
                'consent_version' => '1.0',
            ]);

            AuditService::record(
                AuditActionEnum::CREATE,
                $doc,
                null,
                ['tracking_code' => $doc->tracking_code, 'wants' => $doc->wantsDescription()],
                "Public document claim filed by {$parishioner->username}",
                $parishioner
            );

            return $doc;
        });
    }
}
