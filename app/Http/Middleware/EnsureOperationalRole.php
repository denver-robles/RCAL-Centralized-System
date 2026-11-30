<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureOperationalRole
{
    /**
     * Restrict operational parish modules (certificates, schedules, settings, ledger)
     * to non-admin staff roles.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->isStaff() || $user->isAdmin()) {
            abort(403, 'Access denied. Operational parish modules are not accessible from the administrator interface.');
        }

        return $next($request);
    }
}
