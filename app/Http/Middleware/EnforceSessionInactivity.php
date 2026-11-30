<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class EnforceSessionInactivity
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (! Auth::check() || $request->routeIs('logout')) {
            return $next($request);
        }

        $user = $request->user();
        if (! $user) {
            return $next($request);
        }

        if (! $user->is_active) {
            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            $message = 'This account has been deactivated. Please contact the Archdiocesan Chancery.';

            if ($request->expectsJson() && ! $request->header('X-Inertia')) {
                return response()->json(['message' => $message], 401);
            }

            $request->session()->flash('error', $message);

            if ($request->header('X-Inertia')) {
                return Inertia::location(route('login'));
            }

            return redirect()->route('login')->with('error', $message);
        }

        $timeoutMinutes = max(1, (int) config('session.inactivity_timeout', 5));
        $currentSessionId = $request->session()->getId();

        $expiredByInactivity = $user->isSessionExpiredForInactivity($timeoutMinutes);
        $supersededByOtherSession = config('session.driver') !== 'array'
            && ! empty($user->active_session_id)
            && $user->active_session_id !== $currentSessionId;

        if ($expiredByInactivity || $supersededByOtherSession) {
            if ($expiredByInactivity) {
                $user->clearActiveSession();
            }

            Auth::logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            $message = $expiredByInactivity
                ? 'Your session expired due to inactivity. Please sign in again.'
                : 'Your account was signed in from another session.';

            if ($request->expectsJson() && ! $request->header('X-Inertia')) {
                return response()->json(['message' => $message], 401);
            }

            $request->session()->flash('error', $message);

            if ($request->header('X-Inertia')) {
                return Inertia::location(route('login'));
            }

            return redirect()->route('login')->with('error', $message);
        }

        if (
            empty($user->active_session_id)
            || $user->last_activity_at === null
            || $user->last_activity_at->lte(now()->subSeconds(30))
        ) {
            $user->recordActiveSession($currentSessionId);
        }

        return $next($request);
    }
}
