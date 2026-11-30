<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

<<<<<<< Updated upstream
Schedule::command('audit:prune-retention')->daily();
=======
Schedule::command('audit:prune-retention --days=30')->daily();

// RCAL PIMS Automated Backup Pipeline
Schedule::command('backup:run')->dailyAt('02:00');
Schedule::command('backup:clean')->dailyAt('03:30');
Schedule::command('backup:monitor')->dailyAt('04:00');
>>>>>>> Stashed changes
