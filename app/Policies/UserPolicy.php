<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    /**
     * Determine whether the user can view the account directory.
     */
    public function viewAny(User $user): bool
    {
        return $user->canManageUsers();
    }

    /**
     * Determine whether the user can view a specific user account.
     */
    public function view(User $user, User $model): bool
    {
        return $user->canManageUsers();
    }

    /**
     * Determine whether the user can create accounts.
     */
    public function create(User $user): bool
    {
        return $user->canManageUsers();
    }

    /**
     * Determine whether the user can update an account.
     */
    public function update(User $user, User $model): bool
    {
        return $user->canManageUsers();
    }

    /**
     * Determine whether the user can deactivate an active parishioner account.
     */
    public function deactivate(User $user, User $model): bool
    {
        return $user->canManageUsers()
            && (int) $user->id !== (int) $model->id
            && $model->isParishioner()
            && $model->is_active;
    }

    /**
     * Determine whether the user can activate an inactive parishioner account.
     */
    public function activate(User $user, User $model): bool
    {
        return $user->canManageUsers()
            && (int) $user->id !== (int) $model->id
            && $model->isParishioner()
            && ! $model->is_active;
    }

    /**
     * Determine whether the user can delete an account.
     * Prevents self-deletion and blocks removal of active parishioner accounts.
     */
    public function delete(User $user, User $model): bool
    {
        if (! $user->canManageUsers() || (int) $user->id === (int) $model->id) {
            return false;
        }

        if ($model->isParishioner()) {
            return ! $model->is_active;
        }

        return true;
    }
}
