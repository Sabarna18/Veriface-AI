import { useEffect, useMemo, useState } from "react";
import { NavLink } from "react-router";

import Button from "../ui/Button";

import { publicApi } from "../../api/publicApi";

import { getCachedImage, setCachedImage } from "../../utils/cache/imageCache";

/**
 * Classroom User Avatar
 * ---------------------
 * Loads face images from IndexedDB first.
 * Fetches from the backend only on a cache miss.
 *
 * Images are rendered using temporary object URLs.
 * Object URLs are revoked when the component unmounts
 * or the user/classroom identity changes.
 */
const UserAvatar = ({ userId, classroomId }) => {
  const [avatar, setAvatar] = useState({
    key: null,
    imageUrl: null,
    failed: false,
  });

  const avatarKey = `${classroomId}:${userId}`;

  useEffect(() => {
    let active = true;
    let objectUrl = null;

    const loadAvatar = async () => {
      if (!userId || !classroomId) {
        if (active) {
          setAvatar({
            key: avatarKey,
            imageUrl: null,
            failed: true,
          });
        }
        return;
      }

      try {
        let blob = null;

        // 1. Check IndexedDB first.
        try {
          blob = await getCachedImage(classroomId, userId);
        } catch (cacheError) {
          console.warn("[VeriFace Cache] Failed to read avatar:", cacheError);
        }

        if (!active) return;

        // 2. Fetch from backend on cache miss.
        if (!blob) {
          blob = await publicApi.getUserFaceImage(userId, classroomId);

          if (!active) return;

          if (!(blob instanceof Blob) || blob.size === 0) {
            throw new Error("Invalid face image response.");
          }

          // 3. Persist the image for subsequent visits.
          try {
            await setCachedImage(classroomId, userId, blob);
          } catch (cacheError) {
            // Cache failure must not prevent image rendering.
            console.warn("[VeriFace Cache] Failed to save avatar:", cacheError);
          }
        }

        if (!active) return;

        // 4. Create a temporary browser object URL.
        objectUrl = URL.createObjectURL(blob);

        setAvatar({
          key: avatarKey,
          imageUrl: objectUrl,
          failed: false,
        });
      } catch (error) {
        if (!active) return;

        console.warn(`[VeriFace] Failed to load avatar for ${userId}:`, error);

        setAvatar({
          key: avatarKey,
          imageUrl: null,
          failed: true,
        });
      }
    };

    loadAvatar();

    return () => {
      active = false;

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [userId, classroomId, avatarKey]);

  // Never display an avatar belonging to another identity.
  const isCurrentAvatar = avatar.key === avatarKey;

  return (
    <div className="relative w-10 h-10 rounded-full overflow-hidden bg-gray-100 border flex items-center justify-center">
      {isCurrentAvatar && avatar.imageUrl && !avatar.failed ? (
        <img
          src={avatar.imageUrl}
          alt={`Avatar of ${userId}`}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      ) : (
        <span className="text-xs font-semibold text-gray-400">
          {isCurrentAvatar && avatar.failed ? "N/A" : "..."}
        </span>
      )}
    </div>
  );
};

/**
 * Users Table
 * -----------
 * Displays classroom-scoped users supplied by
 * useClassroomUsers through UsersPage.
 *
 * Features:
 * - IndexedDB avatar caching
 * - User search
 * - Select individual users
 * - Select all filtered users
 * - Pagination
 * - User navigation
 * - User deletion
 */
const UsersTable = ({
  users = [],
  selectedUsers = [],
  onSelectChange,
  onDeleteUser,
  basePath,
  enableNavigation = false,
  classroomId,
}) => {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [searchQuery, setSearchQuery] = useState("");

  /* =======================
     SEARCH FILTER
     ======================= */

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    if (!query) return users;

    return users.filter((user) =>
      String(user.user_id ?? "")
        .toLowerCase()
        .includes(query),
    );
  }, [users, searchQuery]);

  /* =======================
     PAGINATION
     ======================= */

  const totalUsers = filteredUsers.length;
  const totalPages = Math.ceil(totalUsers / pageSize);

  /*
   * Clamp the page during rendering instead of using
   * an effect to synchronize currentPage with totalPages.
   *
   * This avoids setState-in-effect lint errors and
   * prevents invalid pagination after dataset changes.
   */
  const safeCurrentPage = Math.min(currentPage, Math.max(1, totalPages));

  const paginatedUsers = useMemo(() => {
    const start = (safeCurrentPage - 1) * pageSize;

    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, safeCurrentPage, pageSize]);

  const startEntry =
    totalUsers === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;

  const endEntry = Math.min(safeCurrentPage * pageSize, totalUsers);

  /* =======================
     SELECTION
     ======================= */

  const toggleUser = (userId) => {
    const isSelected = selectedUsers.includes(userId);

    onSelectChange(
      isSelected
        ? selectedUsers.filter((id) => id !== userId)
        : [...selectedUsers, userId],
    );
  };

  const allFilteredSelected =
    filteredUsers.length > 0 &&
    filteredUsers.every((user) => selectedUsers.includes(user.user_id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredIds = new Set(filteredUsers.map((user) => user.user_id));

      onSelectChange(selectedUsers.filter((id) => !filteredIds.has(id)));
    } else {
      const selectedIds = new Set(selectedUsers);

      filteredUsers.forEach((user) => {
        selectedIds.add(user.user_id);
      });

      onSelectChange([...selectedIds]);
    }
  };

  /* =======================
     PAGE BUTTONS
     ======================= */

  const pageNumbers = useMemo(() => {
    const pages = [];

    const start = Math.max(1, safeCurrentPage - 2);
    const end = Math.min(totalPages, start + 4);

    for (let page = start; page <= end; page++) {
      pages.push(page);
    }

    return pages;
  }, [safeCurrentPage, totalPages]);

  /* =======================
     EMPTY STATE
     ======================= */

  if (users.length === 0) {
    return (
      <div className="mt-8 bg-white border rounded-2xl p-10 text-center shadow-sm">
        <h3 className="text-lg font-semibold text-gray-900">No Users Found</h3>

        <p className="text-sm text-gray-500 mt-1">
          This classroom does not have any registered users.
        </p>
      </div>
    );
  }

  /* =======================
     RENDER
     ======================= */

  return (
    <div className="mt-8 bg-white rounded-2xl border shadow-sm overflow-hidden">
      {/* HEADER */}
      <div className="px-6 py-4 bg-gray-50 border-b flex flex-col sm:flex-row gap-4 sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Classroom Users
          </h2>

          <p className="text-sm text-gray-500">
            Showing {startEntry}–{endEntry} of {totalUsers}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* SEARCH */}
          <input
            type="text"
            placeholder="Search user ID..."
            value={searchQuery}
            onChange={(event) => {
              setSearchQuery(event.target.value);
              setCurrentPage(1);
            }}
            className="border rounded-md px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-500"
          />

          {/* PAGE SIZE */}
          <select
            value={pageSize}
            onChange={(event) => {
              setPageSize(Number(event.target.value));
              setCurrentPage(1);
            }}
            className="border rounded-md px-2 py-1.5 text-sm"
            aria-label="Users per page"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TABLE */}
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-100 border-b sticky top-0 z-10">
            <tr>
              <th className="px-6 py-3">
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={toggleSelectAll}
                  className="w-4 h-4 accent-blue-600"
                  aria-label="Select all filtered users"
                />
              </th>

              <th className="px-6 py-3 text-left font-semibold text-gray-700">
                Avatar
              </th>

              <th className="px-6 py-3 text-left font-semibold text-gray-700">
                User ID
              </th>

              <th className="px-6 py-3 text-left font-semibold text-gray-700">
                Created At
              </th>

              <th className="px-6 py-3 text-left font-semibold text-gray-700">
                Actions
              </th>
            </tr>
          </thead>

          <tbody className="divide-y">
            {paginatedUsers.map((user) => (
              <tr key={user.user_id} className="hover:bg-blue-50 transition">
                {/* SELECTION */}
                <td className="px-6 py-4">
                  <input
                    type="checkbox"
                    checked={selectedUsers.includes(user.user_id)}
                    onChange={() => toggleUser(user.user_id)}
                    className="w-4 h-4 accent-blue-600"
                    aria-label={`Select ${user.user_id}`}
                  />
                </td>

                {/* CACHED AVATAR */}
                <td className="px-6 py-4">
                  <UserAvatar userId={user.user_id} classroomId={classroomId} />
                </td>

                {/* USER ID */}
                <td className="px-6 py-4 font-medium">
                  {enableNavigation ? (
                    <NavLink
                      to={`${basePath}/users/${encodeURIComponent(
                        user.user_id,
                      )}`}
                      className="text-blue-600 hover:underline"
                    >
                      {user.user_id}
                    </NavLink>
                  ) : (
                    user.user_id
                  )}
                </td>

                {/* CREATED AT */}
                <td className="px-6 py-4 text-gray-600">
                  {user.created_at
                    ? new Date(user.created_at).toLocaleString()
                    : "-"}
                </td>

                {/* ACTIONS */}
                <td className="px-6 py-4">
                  <Button
                    variant="danger"
                    onClick={() => onDeleteUser(user.user_id)}
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            ))}

            {filteredUsers.length === 0 && (
              <tr>
                <td
                  colSpan={5}
                  className="px-6 py-10 text-center text-gray-500"
                >
                  No users match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* PAGINATION FOOTER */}
      {totalPages > 1 && (
        <div className="px-6 py-4 border-t bg-gray-50 flex justify-between items-center text-sm">
          <span className="text-gray-600">
            Page {safeCurrentPage} of {totalPages}
          </span>

          <div className="flex items-center gap-1">
            <button
              disabled={safeCurrentPage === 1}
              onClick={() => setCurrentPage(safeCurrentPage - 1)}
              className="px-3 py-1.5 border rounded-md disabled:opacity-40 hover:bg-gray-100"
            >
              Prev
            </button>

            {pageNumbers.map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                aria-current={page === safeCurrentPage ? "page" : undefined}
                className={`px-3 py-1.5 border rounded-md text-sm ${
                  page === safeCurrentPage
                    ? "bg-blue-600 text-white border-blue-600"
                    : "hover:bg-gray-100"
                }`}
              >
                {page}
              </button>
            ))}

            <button
              disabled={safeCurrentPage === totalPages}
              onClick={() => setCurrentPage(safeCurrentPage + 1)}
              className="px-3 py-1.5 border rounded-md disabled:opacity-40 hover:bg-gray-100"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default UsersTable;
