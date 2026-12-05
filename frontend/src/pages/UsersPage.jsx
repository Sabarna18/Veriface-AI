import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";

import { deleteUser, deleteMultipleUsers, deleteAllUsers } from "../api";

import UsersTable from "../components/tables/UsersTable";
import { useToast } from "../components/ui/useToast";
import { useClassroomUsers } from "../hooks/useClassroomUsers";

/**
 * UsersPage
 * ---------
 * Classroom-scoped user management page.
 *
 * Route:
 * /classrooms/:classroomId/users
 *
 * Data handling:
 * - Cache-first user loading through useClassroomUsers.
 * - Manual refresh through the hook.
 * - Avatar caching handled by UsersTable.
 * - Cache invalidation handled by the hook after mutations.
 */
const UsersPage = () => {
  const { classroomId } = useParams();
  const { toast } = useToast();

  const [selectedUsers, setSelectedUsers] = useState([]);
  const [deleting, setDeleting] = useState(false);

  const { users, loading, refreshing, error, refresh } =
    useClassroomUsers(classroomId);

  /* =======================
     RESET SELECTION
     ======================= */

  useEffect(() => {
    setSelectedUsers([]);
  }, [classroomId]);

  /* =======================
     MANUAL REFRESH
     ======================= */

  const handleRefresh = useCallback(async () => {
    try {
      await refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to refresh users");
    }
  }, [refresh, toast]);

  /* =======================
     DELETE SINGLE USER
     ======================= */

  const handleDeleteUser = useCallback(
    async (userId) => {
      if (!classroomId || deleting) return;

      if (!window.confirm(`Delete user ${userId}?`)) {
        return;
      }

      setDeleting(true);

      try {
        await deleteUser(userId, classroomId);

        toast.success(`User ${userId} deleted`);

        // Force a fresh API request and update the local cache.
        await refresh();
      } catch (err) {
        toast.error(err?.message || "Failed to delete user");
      } finally {
        setDeleting(false);
      }
    },
    [classroomId, deleting, refresh, toast],
  );

  /* =======================
     DELETE SELECTED USERS
     ======================= */

  const handleDeleteSelected = useCallback(async () => {
    if (!classroomId || deleting) return;

    if (selectedUsers.length === 0) {
      toast.info("No users selected");
      return;
    }

    if (!window.confirm(`Delete ${selectedUsers.length} selected users?`)) {
      return;
    }

    setDeleting(true);

    try {
      await deleteMultipleUsers(selectedUsers, classroomId);

      setSelectedUsers([]);

      toast.success("Selected users deleted");

      await refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to delete users");
    } finally {
      setDeleting(false);
    }
  }, [classroomId, deleting, selectedUsers, refresh, toast]);

  /* =======================
     DELETE ALL USERS
     ======================= */

  const handleDeleteAll = useCallback(async () => {
    if (!classroomId || deleting) return;

    if (!window.confirm("Delete ALL users in this classroom?")) {
      return;
    }

    setDeleting(true);

    try {
      await deleteAllUsers(classroomId);

      setSelectedUsers([]);

      toast.success("All users deleted");

      await refresh();
    } catch (err) {
      toast.error(err?.message || "Failed to delete all users");
    } finally {
      setDeleting(false);
    }
  }, [classroomId, deleting, refresh, toast]);

  /* =======================
     MISSING CLASSROOM
     ======================= */

  if (!classroomId) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-700">
            Classroom ID is missing from the URL.
          </p>
        </div>
      </div>
    );
  }

  /* =======================
     RENDER
     ======================= */

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* PAGE HEADER */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold text-gray-900">Users</h1>

        <p className="text-sm text-gray-500">
          Manage users enrolled in classroom{" "}
          <span className="font-medium">{classroomId}</span>
        </p>
      </div>

      {/* ACTION BAR */}
      <div className="bg-white border rounded-lg shadow-sm px-4 py-3 flex flex-wrap gap-3 items-center">
        <button
          onClick={handleRefresh}
          disabled={loading || refreshing || deleting}
          className="px-4 py-2 rounded-md text-sm font-medium bg-gray-100 hover:bg-gray-200 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {refreshing ? "Refreshing..." : "Refresh"}
        </button>

        <button
          onClick={handleDeleteSelected}
          disabled={loading || deleting || selectedUsers.length === 0}
          className="px-4 py-2 rounded-md text-sm font-medium bg-red-50 text-red-600 border border-red-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-red-100 transition"
        >
          {deleting ? "Deleting..." : "Delete Selected"}
        </button>

        <button
          onClick={handleDeleteAll}
          disabled={loading || deleting || users.length === 0}
          className="px-4 py-2 rounded-md text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Delete All
        </button>

        {selectedUsers.length > 0 && (
          <span className="ml-auto text-sm text-gray-600">
            {selectedUsers.length} selected
          </span>
        )}
      </div>

      {/* CONTENT */}
      <div className="bg-white border rounded-lg shadow-sm p-4">
        {loading ? (
          <div className="py-10 text-center text-sm text-gray-500">
            Loading users...
          </div>
        ) : error && users.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-red-600">
              {error.message || "Failed to load users"}
            </p>

            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-4 py-2 rounded-md text-sm font-medium bg-gray-100 hover:bg-gray-200 disabled:opacity-50"
            >
              Try Again
            </button>
          </div>
        ) : (
          <>
            {error && (
              <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2">
                <p className="text-sm text-amber-700">
                  Could not refresh users. Showing previously cached data.
                </p>
              </div>
            )}

            <UsersTable
              users={users}
              selectedUsers={selectedUsers}
              onSelectChange={setSelectedUsers}
              onDeleteUser={handleDeleteUser}
              enableNavigation={true}
              basePath={`/classrooms/${classroomId}`}
              classroomId={classroomId}
            />
          </>
        )}
      </div>
    </div>
  );
};

export default UsersPage;
