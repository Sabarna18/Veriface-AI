// src/api/publicApi.js
import { httpPublic } from "./httpPublic";

export const publicApi = {
  /* ===============================
       ATTENDANCE (PUBLIC)
       =============================== */

  // POST /attendance/mark/{user_id}
  markAttendance: (userId, classroomId) => {
    return httpPublic(
      `/attendance/mark/${userId}?classroom_id=${classroomId}`,
      { method: "POST" },
    );
  },

  // GET /attendance/today
  fetchTodayAttendance: (classroomId) => {
    return httpPublic(`/attendance/today?classroom_id=${classroomId}`);
  },

  // GET /attendance/by-date
  fetchAttendanceByDate: (classroomId, attendanceDate) => {
    return httpPublic(
      `/attendance/by-date?classroom_id=${classroomId}&attendance_date=${attendanceDate}`,
    );
  },

  // GET /attendance/all
  fetchAllAttendanceForClassroom: (classroomId) => {
    return httpPublic(`/attendance/all?classroom_id=${classroomId}`);
  },

  // GET /attendance/status/{user_id}
  fetchUserAttendanceStatus: (userId, classroomId) => {
    return httpPublic(
      `/attendance/status/${userId}?classroom_id=${classroomId}`,
    );
  },

  /* ===============================
     CLASSROOMS (PUBLIC)
     =============================== */

  // GET /classrooms
  listClassrooms: () => {
    return httpPublic("/classrooms");
  },

  // GET /classrooms/{classroom_id}/users
  listUsersInClassroom: (classroomId) => {
    return httpPublic(`/classrooms/${classroomId}/users`);
  },

  // GET /classrooms/{classroom_id}/attendance/today
  getTodayAttendanceForClassroom: (classroomId) => {
    return httpPublic(`/classrooms/${classroomId}/attendance/today`);
  },

  /* ===============================
    USERS (PUBLIC)
    =============================== */

  // GET /users/{user_id}
  fetchUser: (userId, classroomId) => {
    return httpPublic(`/users/${userId}?classroom_id=${classroomId}`);
  },

  // GET /users
  fetchUsers: (classroomId, userIds = []) => {
    const params = new URLSearchParams({
      classroom_id: classroomId,
    });

    userIds.forEach((id) => params.append("user_ids", id));

    return httpPublic(`/users?${params.toString()}`);
  },

  // GET /users/{user_id}/image
  getUserFaceImage: (userId, classroomId) => {
    const params = new URLSearchParams({
      classroom_id: String(classroomId),
    });

    return httpPublic(
      `/users/${encodeURIComponent(userId)}/image?${params.toString()}`,
      {
        responseType: "blob",
      },
    );
  },

  /* ===============================
    FACE RECOGNITION (PUBLIC)
    =============================== */

  // POST /recognize/
  // POST /recognize/
  recognizeUser: async (userId, imageFile) => {
    if (!imageFile) {
      throw new Error("Image file is required");
    }

    const formData = new FormData();

    formData.append("user_id", userId);

    formData.append("image", imageFile);

    const response = await httpPublic("/recognize/", {
      method: "POST",

      body: formData,

      isFormData: true,
    });

    /**
     * Backend may return:
     *
     * {
     *   verified: false,
     *   reason: "OUTDATED_EMBEDDING"
     * }
     */

    if (response?.reason === "OUTDATED_EMBEDDING") {
      return {
        ...response,

        message: "Face embedding outdated. Please re-register user.",
      };
    }

    return response;
  },
};
