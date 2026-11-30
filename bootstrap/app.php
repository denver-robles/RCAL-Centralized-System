<?php

use App\Http\Middleware\EnforceSessionInactivity;
use App\Http\Middleware\EnsureOperationalRole;
use App\Http\Middleware\EnsureParishionerIsolation;
use App\Http\Middleware\EnsurePasswordIsChanged;
use App\Http\Middleware\EnsureStaffRole;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PreventBackHistory;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )

    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(at: '*');

        $middleware->validateCsrfTokens(except: [
            'stripe/webhook',
        ]);

        $middleware->web(append: [
            SecurityHeaders::class,
            EnforceSessionInactivity::class,
            HandleInertiaRequests::class,
            EnsurePasswordIsChanged::class,
            EnsureParishionerIsolation::class,
            PreventBackHistory::class,
        ]);

        $middleware->alias([
            'staff' => EnsureStaffRole::class,
            'operational' => EnsureOperationalRole::class,
            'parishioner.isolate' => EnsureParishionerIsolation::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->render(function (ThrottleRequestsException $e, Request $request) {
            if ($request->routeIs('login.post', 'login.face') && ! $request->expectsJson()) {
                $retryAfter = max(1, (int) ($e->getHeaders()['Retry-After'] ?? 60));
                $message = "Too many sign-in attempts. Please wait {$retryAfter} seconds before trying again.";

                $errors = $request->routeIs('login.face')
                    ? ['email' => $message, 'captured_image' => $message]
                    : ['identifier' => $message];

                return back()->withErrors($errors);
            }

            return null;
        });
    })->create();
