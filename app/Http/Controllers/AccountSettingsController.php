<?php

namespace App\Http\Controllers;

use App\Enums\AuditActionEnum;
use App\Models\Parish;
use App\Models\User;
use App\Rules\PhilippineMobileNumber;
use App\Services\AuditService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class AccountSettingsController extends Controller
{
    /**
     * Display the universal account settings page.
     */
    public function edit(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();

        $parishes = Parish::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'municipality', 'city_municipality']);

        return Inertia::render('Account/Settings', [
            'userProfile' => [
                'id' => $user->id,
                'username' => $user->username,
                'email' => $user->email,
                'display_name' => $user->display_name,
                'first_name' => $user->first_name,
                'middle_name' => $user->middle_name,
                'last_name' => $user->last_name,
                'name_suffix' => $user->name_suffix,
                'date_of_birth' => $user->date_of_birth?->format('Y-m-d'),
                'phone' => $user->phone,
                'postal_address' => $user->postal_address,
                'role' => $user->role?->value,
                'role_label' => $user->role?->label(),
                'is_staff' => $user->isStaff(),
                'is_parishioner' => $user->isParishioner(),
                'is_archdiocese_wide' => $user->isArchdioceseWide(),
                'home_parish_id' => $user->home_parish_id,
                'home_parish_name' => $user->homeParish?->name,
                'identity_status' => $user->identity_status ?? 'unverified',
                'id_verified_at' => $user->id_verified_at?->format('F j, Y'),
                'extracted_id_type' => $user->extracted_id_type,
                'id_number_masked' => $user->id_number_masked,
                'has_face_reference' => $user->hasFaceReference(),
                'created_at' => $user->created_at?->format('F j, Y'),
                'last_login_at' => $user->last_login_at?->format('F j, Y g:i A'),
            ],
            'parishes' => $parishes,
        ]);
    }

    /**
     * Update user contact and personal information.
     */
    public function updateProfile(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'display_name' => ['nullable', 'string', 'max:160'],
            'first_name' => ['nullable', 'string', 'max:60'],
            'middle_name' => ['nullable', 'string', 'max:60'],
            'last_name' => ['nullable', 'string', 'max:60'],
            'name_suffix' => ['nullable', 'string', 'max:20'],
<<<<<<< HEAD
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['required', 'string', 'max:30', new PhilippineMobileNumber],
=======
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)->whereNull('deleted_at')],
            'phone' => ['required', 'string', 'max:30'],
>>>>>>> 251e3abb33158a6e112bce776aa17780010ca71c
            'postal_address' => ['nullable', 'string', 'max:500'],
            'date_of_birth' => ['nullable', 'date'],
        ]);

        $firstName = isset($validated['first_name']) ? trim((string) $validated['first_name']) : null;
        $middleName = isset($validated['middle_name']) ? trim((string) $validated['middle_name']) : null;
        $lastName = isset($validated['last_name']) ? trim((string) $validated['last_name']) : null;
        $suffix = isset($validated['name_suffix']) ? trim((string) $validated['name_suffix']) : null;

        $displayName = ! empty($validated['display_name'])
            ? trim($validated['display_name'])
            : trim("{$firstName} ".($middleName ? "{$middleName} " : '')."{$lastName}".($suffix ? " {$suffix}" : ''));

        if (empty($displayName)) {
            $displayName = $user->username;
        }

        $user->update([
            'display_name' => $displayName,
            'first_name' => $firstName,
            'middle_name' => $middleName,
            'last_name' => $lastName,
            'name_suffix' => $suffix,
            'email' => strtolower(trim($validated['email'])),
            'phone' => PhilippineMobileNumber::normalize($validated['phone']),
            'postal_address' => isset($validated['postal_address']) ? trim($validated['postal_address']) : null,
            'date_of_birth' => $validated['date_of_birth'] ?? null,
        ]);

        AuditService::record(
            AuditActionEnum::UPDATE,
            $user,
            note: "Updated contact information and profile for user {$user->username}"
        );

        return back()->with('success', 'Profile and contact information updated successfully.');
    }

    /**
     * Update user credentials (username and/or password).
     */
    public function updateCredentials(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'username' => ['required', 'string', 'max:80', 'regex:/^[a-zA-Z0-9._-]+$/', Rule::unique('users', 'username')->ignore($user->id)->whereNull('deleted_at')],
            'current_password' => ['nullable', 'string'],
            'password' => ['nullable', 'string', 'min:8', 'confirmed'],
        ]);

        $updates = [];
        $logDetails = [];

        // Update username if changed
        $newUsername = trim($validated['username']);
        if ($newUsername !== $user->username) {
            $updates['username'] = $newUsername;
            $logDetails[] = "Username changed from {$user->username} to {$newUsername}";
        }

        // Update password if provided
        if (! empty($validated['password'])) {
            if (empty($validated['current_password'])) {
                throw ValidationException::withMessages([
                    'current_password' => ['Current password is required to set a new password.'],
                ]);
            }

            if (! Hash::check($validated['current_password'], $user->password)) {
                throw ValidationException::withMessages([
                    'current_password' => ['The provided current password does not match our records.'],
                ]);
            }

            $updates['password'] = Hash::make($validated['password']);
            $updates['must_change_password'] = false;
            $logDetails[] = 'Password updated successfully';
        }

        if (! empty($updates)) {
            $user->update($updates);

            AuditService::record(
                AuditActionEnum::UPDATE,
                $user,
                note: 'Credentials updated: '.implode(', ', $logDetails)
            );

            return back()->with('success', 'Your credentials have been updated successfully.');
        }

        return back()->with('success', 'No credential changes were made.');
    }
}
