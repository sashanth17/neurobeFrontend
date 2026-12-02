import moment from "moment";
import { useState } from "react";
import Swal from "sweetalert2";

export const useSetState = (initialState: any) => {
  const [state, setState] = useState(initialState);

  const newSetState = (newState: any) => {
    setState((prevState: any) => {
      const patch = typeof newState === "function" ? newState(prevState) : newState;
      return { ...prevState, ...patch };
    });
  };
  return [state, newSetState];
};

export const decodeToken = (token?: string | null): any => {
  if (!token && typeof window !== "undefined") {
    token = localStorage.getItem("token");
  }
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch (e) {
    try {
      const parts = token.split(".");
      return JSON.parse(atob(parts[1]));
    } catch {
      return null;
    }
  }
};

export interface AuthUserInfo {
  id?: number | string;
  user_id?: number | string;
  register_number?: string;
  role?: string;
  email?: string;
  organization_id?: number;
  first_name?: string;
  last_name?: string;
  name?: string;
  is_admin?: boolean;
  raw_user?: any;
  decoded_token?: any;
}

export const getAuthUser = (): AuthUserInfo => {
  if (typeof window === "undefined") return {};
  try {
    const token = localStorage.getItem("token");
    const decoded = decodeToken(token);
    const userStr = localStorage.getItem("user");
    const user = userStr ? JSON.parse(userStr) : {};

    const rawId = decoded?.sub ?? user?.id ?? user?.user_id;
    const numId = rawId !== undefined && rawId !== null && !isNaN(Number(rawId)) ? Number(rawId) : rawId;

    const regNum =
      decoded?.register_number ||
      decoded?.student_register_number ||
      decoded?.employee_register_number ||
      user?.register_number ||
      user?.registry_employee_number ||
      user?.student_register_number ||
      user?.employee_register_number ||
      "";

    const role = decoded?.role || user?.role || "";
    const normRole = String(role).trim().toLowerCase().replace(/[\s_]+/g, "");
    const isAdmin =
      normRole === "superadmin" ||
      normRole === "erpadmin" ||
      normRole === "admin" ||
      normRole === "administrator";

    const orgId = decoded?.organization_id ?? user?.organization_id ?? getOrganizationId();

    return {
      id: numId,
      user_id: numId,
      register_number: regNum ? String(regNum).trim() : undefined,
      role: role,
      email: decoded?.email || user?.email,
      organization_id: orgId ? Number(orgId) : undefined,
      first_name: user?.first_name,
      last_name: user?.last_name,
      name: `${user?.first_name || ""} ${user?.last_name || ""}`.trim() || user?.name || decoded?.email || user?.email || "",
      is_admin: isAdmin,
      raw_user: user,
      decoded_token: decoded,
    };
  } catch (e) {
    console.error("Failed to parse auth user:", e);
    return {};
  }
};

export const isCreatedByCurrentUser = (item: any, authUser?: AuthUserInfo): boolean => {
  const current = authUser || getAuthUser();
  if (!current || current.is_admin) return true; // Super Admin & ERP Admin can see all

  const authId = current.id !== undefined && current.id !== null ? String(current.id) : null;
  const authReg = current.register_number ? String(current.register_number).toLowerCase().trim() : null;
  const authEmail = current.email ? String(current.email).toLowerCase().trim() : null;
  const authName = current.name ? String(current.name).toLowerCase().trim() : null;

  // 1. Exact created_by_id match
  if (item.created_by_id !== undefined && item.created_by_id !== null && authId && String(item.created_by_id) === authId) {
    return true;
  }

  // 2. Created by register number match
  if (item.created_by_register_number && authReg && String(item.created_by_register_number).toLowerCase().trim() === authReg) {
    return true;
  }

  // 3. String name or email in created_by / created_by_name
  const creatorStrings = [item.created_by, item.created_by_name, item.faculty_name].filter(Boolean).map(s => String(s).toLowerCase().trim());
  for (const cs of creatorStrings) {
    if (authEmail && cs === authEmail) return true;
    if (authName && (cs === authName || cs.includes(authName) || authName.includes(cs))) return true;
    if (authReg && cs === authReg) return true;
  }

  // 4. Coordinator or Instructor assignments matching current user ID
  if (authId) {
    if (String(item.coordinator_id) === authId || String(item.instructor_id) === authId) return true;
    if (String(item.faculty_id) === authId || String(item.user_id) === authId) return true;
  }

  return false;
};

export const getOrganizationId = (): number => {
  if (typeof window !== "undefined") {
    try {
      const directOrgId = localStorage.getItem("organization_id");
      if (directOrgId !== null && directOrgId !== undefined && directOrgId !== "") {
        return Number(directOrgId);
      }
      const userStr = localStorage.getItem("user");
      if (userStr) {
        const user = JSON.parse(userStr);
        if (user?.organization_id !== undefined && user?.organization_id !== null) {
          return Number(user.organization_id);
        }
      }
    } catch (e) {
      console.error("Failed to parse organization_id", e);
    }
  }
  return 1;
};

type ToastVariant = "success" | "error" | "warning";

const TOAST_META: Record<
  ToastVariant,
  { label: string; popupClass: string; iconClass: string; labelClass: string; svg: string }
> = {
  success: {
    label: "Success",
    popupClass: "ui-toast-success",
    iconClass: "ui-toast-icon-success",
    labelClass: "ui-toast-label-success",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`,
  },
  error: {
    label: "Error",
    popupClass: "ui-toast-error",
    iconClass: "ui-toast-icon-error",
    labelClass: "ui-toast-label-error",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
  },
  warning: {
    label: "Notice",
    popupClass: "ui-toast-warning",
    iconClass: "ui-toast-icon-warning",
    labelClass: "ui-toast-label-warning",
    svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  },
};

const escapeToastHtml = (text: string): string =>
  String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const showToast = (variant: ToastVariant, message: string, timerMs: number) => {
  const meta = TOAST_META[variant];
  const toast = Swal.mixin({
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    showCloseButton: true,
    timer: timerMs,
    timerProgressBar: true,
    customClass: {
      container: "ui-toast-container",
      popup: `ui-toast ${meta.popupClass}`,
    },
    didOpen: (toastEl) => {
      toastEl.addEventListener("mouseenter", Swal.stopTimer);
      toastEl.addEventListener("mouseleave", Swal.resumeTimer);
    },
  });

  toast.fire({
    html: `
      <div class="ui-toast-body">
        <div class="ui-toast-icon ${meta.iconClass}">${meta.svg}</div>
        <div class="ui-toast-content">
          <div class="ui-toast-label ${meta.labelClass}">${meta.label}</div>
          <div class="ui-toast-message">${escapeToastHtml(message)}</div>
        </div>
      </div>
    `,
  });
};

export const Success = (message: string) => {
  showToast("success", message || "Completed successfully", 3200);
};

export const LIMIT_EXHAUSTED_MESSAGE =
  "Your generation limit is exhausted so ask your admin to request for more.";

export const isLimitExhaustion = (error: any): boolean => {
  if (!error) return false;

  // Check HTTP 429 status
  if (
    error?.response?.status === 429 ||
    error?.status === 429 ||
    error?.statusCode === 429
  ) {
    return true;
  }

  // Check text content across various fields
  const candidates: string[] = [
    typeof error === "string" ? error : "",
    error?.message || "",
    error?.response?.data?.detail || "",
    error?.response?.data?.message || "",
    error?.data?.detail || "",
    error?.data?.message || "",
    error?.detail || "",
    error?.error || "",
    error?.state?.error || "",
  ];

  const fullText = candidates.filter(Boolean).join(" ").toLowerCase();
  const limitKeywords = [
    "limit exhausted",
    "generation limit",
    "limit exceed",
    "quota exceeded",
    "maximum allowed generations",
    "organization generation limit",
    "course generation limit",
    "generation limit exhausted",
    "too many requests",
    "rate limit",
  ];

  return limitKeywords.some((keyword) => fullText.includes(keyword));
};

export const showLimitExhaustedModal = (detail?: string) => {
  return Swal.fire({
    icon: "warning",
    title: "Generation Limit Exhausted",
    html: `
      <div style="text-align: left; font-size: 14px; line-height: 1.6; color: #374151;">
        <p style="margin-bottom: 12px; font-weight: 600; color: #b45309;">
          ⚠️ Your AI generation limit has been reached.
        </p>
        <p style="margin-bottom: 8px;">
          <strong>Reason:</strong> You or your organization have consumed the allotted quota for this action.
        </p>
        <p style="margin-bottom: 12px; background: #fef3c7; padding: 10px 14px; border-radius: 8px; border-left: 4px solid #f59e0b; color: #92400e; font-weight: 500;">
          💡 <strong>Solution:</strong> Your generation limit is exhausted so ask your admin to request for more.
        </p>
        ${
          detail && typeof detail === "string" && !detail.includes("<")
            ? `<details style="margin-top: 8px; font-size: 12px; color: #6b7280; cursor: pointer;">
                 <summary>Technical Details</summary>
                 <pre style="white-space: pre-wrap; word-break: break-all; margin-top: 4px; padding: 6px; background: #f3f4f6; border-radius: 4px;">${detail}</pre>
               </details>`
            : ""
        }
      </div>
    `,
    confirmButtonText: "Understood",
    confirmButtonColor: "#f59e0b",
    customClass: {
      popup: "sweet-alerts",
      confirmButton: "btn btn-warning px-5 py-2 font-semibold text-white",
    },
  });
};

export const getErrorMessage = (
  error: any,
  fallback: string = "Operation failed"
): string => {
  if (isLimitExhaustion(error)) {
    return LIMIT_EXHAUSTED_MESSAGE;
  }
  if (!error) return fallback;
  if (typeof error === "string") return error;

  const data = error?.response?.data;
  if (data) {
    if (typeof data === "string") return data;
    if (typeof data.detail === "string") return data.detail;
    if (Array.isArray(data.detail)) {
      return data.detail.map((d: any) => d?.msg || JSON.stringify(d)).join(", ");
    }
    if (data.detail && typeof data.detail === "object") {
      return data.detail.message || data.detail.detail || JSON.stringify(data.detail);
    }
    if (typeof data.message === "string") return data.message;
    if (typeof data.error === "string") return data.error;
  }

  if (error?.detail) {
    const d = error.detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) return d.map((x: any) => x?.msg || JSON.stringify(x)).join(", ");
    return typeof d === "object" ? (d.message || d.detail || JSON.stringify(d)) : String(d);
  }

  if (error?.message) return String(error.message);
  if (error?.error) return String(error.error);
  return fallback;
};

export const Failure = (message: any, error?: any) => {
  const isLimit = isLimitExhaustion(error || message);
  let finalMessage: string;

  if (isLimit) {
    finalMessage = LIMIT_EXHAUSTED_MESSAGE;
  } else if (error) {
    finalMessage = getErrorMessage(error, typeof message === "string" ? message : "Operation failed");
  } else if (typeof message === "string") {
    finalMessage = message;
  } else {
    finalMessage = getErrorMessage(message, "Operation failed");
  }

  showToast(isLimit ? "warning" : "error", finalMessage, isLimit ? 6000 : 4200);

  if (isLimit) {
    showLimitExhaustedModal(
      typeof error === "string"
        ? error
        : error?.response?.data?.detail || error?.message || message
    );
  }
};

export const truncateText = (text: string, maxLength: number = 25) => {
  if (!text) return "";

  const capitalized =
    text?.charAt(0).toUpperCase() + text?.slice(1)?.toLowerCase();

  return capitalized.length > maxLength
    ? capitalized?.substring(0, maxLength) + "..."
    : capitalized;
};

export const showDeleteAlert = (onConfirm, onCancel, title) => {
  const swalWithBootstrapButtons = Swal.mixin({
    customClass: {
      confirmButton: "btn confirm", // Add a custom class for the confirm button
      cancelButton: "btn cancel-btn", // Add a custom class for the cancel button
      popup: "sweet-alerts",
    },
    buttonsStyling: false,
    confirmButtonColor: "#1E3786",
    cancelButtonColor: "#d33",
  });

  swalWithBootstrapButtons
    .fire({
      title: title ? title : "Are you sure to cancel order?",
      // text: "You won't be able to Delete this!",
      icon: "warning",
      showCancelButton: true,
      // confirmButtonText: 'Yes, delete it!',
      // cancelButtonText: 'No, cancel!',
      reverseButtons: true,
      padding: "2em",
    })
    .then((result) => {
      if (result.isConfirmed) {
        onConfirm();
      } else if (result.dismiss === Swal.DismissReason.cancel) {
        onCancel();
      }
    });
};

export const getPasswordStrength = (password: string) => {
  if (!password) return "";

  // Weak: <6 chars
  if (password.length < 6) return "weak";

  // Medium: >=6 chars but missing complexity
  const hasNumber = /\d/.test(password);
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasSpecial = /[^a-zA-Z0-9]/.test(password);

  if (hasLetter && hasNumber && hasSpecial && password.length >= 8) {
    return "strong";
  }

  return "medium";
};

export const handlePasswordChange = (value: string) => {
  const hints = {
    length: value.length >= 8,
    number: /\d/.test(value),
    special: /[^a-zA-Z0-9]/.test(value),
  };

  const strength = !value
    ? ""
    : hints.length && hints.number && hints.special
    ? "strong"
    : value.length >= 6
    ? "medium"
    : "weak";
  return strength;
};

export const toISO = (date) => new Date(date).toISOString();

export const objIsEmpty = (obj: object) => {
  for (let key in obj) {
    if (obj.hasOwnProperty(key)) return false;
  }
  return true;
};

export const getDropdownObject = (apiValue: string, optionsArray: any[]) => {
  return optionsArray.find((option) => option.value === apiValue) || null;
};

export const capitalizeFLetter = (string = "") => {
  if (string?.length > 0) {
    return string?.charAt(0)?.toUpperCase() + string?.slice(1);
  }
  return string;
};

export const Dropdown = (arr: any, label: string) => {
  if (!Array.isArray(arr)) return [];
  const array = arr.filter(Boolean).map((item: any) => ({
    value: item?.id,
    label:
      item?.[label] ||
      item?.name ||
      item?.department_name ||
      item?.programme_name ||
      (item?.start_year && item?.end_year ? `${item.start_year} - ${item.end_year}` : "") ||
      "",
  }));
  return array;
};

export const StringDropdown = (label: string) => {
  const data = { value: label, label: capitalizeFLetter(label) };

  return data;
};

export const MultiDropdown = (arr: any, label: string) => {
  const array = arr?.map((item: any) => ({
    value: item?.id,
    name: item[label],
  }));
  return array;
};

export const UserDropdown = (arr: any, labelFn: (item: any) => string) => {
  const array = arr?.map((item: any) => ({
    value: item?.id,
    label: labelFn(item),
  }));
  return array;
};

export const getFileNameFromUrl = (url: string) => {
  const urlObject = new URL(url);
  const pathname = urlObject.pathname;
  const filename = pathname.substring(pathname.lastIndexOf("/") + 1);
  return filename;
};

export const convertUrlToFile = async (url: any, filename: any) => {
  const response = await fetch(url);
  const blob = await response.blob();
  return new File([blob], filename, { type: blob.type });
};

export const urlToFile = async (url, filename = null) => {
  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(
        `Failed to fetch image: ${response.status} ${response.statusText}`
      );
    }

    const blob = await response.blob();

    // Extract filename from URL if not provided
    let finalFilename = filename;
    if (!finalFilename) {
      const urlParts = url.split("/");
      finalFilename = urlParts[urlParts.length - 1] || "image.jpg";
    }

    // Create File object from blob
    return new File([blob], finalFilename, { type: blob.type });
  } catch (error) {
    console.error("Error converting URL to File:", error);
    throw error;
  }
};

export const isValidImageUrl = (url: string) => {
  const imageExtensions = [".jpg", ".jpeg", ".png", ".gif", ".bmp", ".webp"];
  return imageExtensions.some((ext) => url?.toLowerCase().endsWith(ext));
};

export const getTimeOnly = (date: Date | null) => {
  return date ? new Date(0, 0, 0, date.getHours(), date.getMinutes()) : null;
};

export const createTime = (date: Date | string | number | null) => {
  const source = date ? new Date(date) : new Date(); // ensure it's a Date object

  if (isNaN(source.getTime())) {
    // fallback in case the date is invalid
    const now = new Date();
    return new Date(0, 0, 0, now.getHours(), now.getMinutes());
  }

  return new Date(0, 0, 0, source.getHours(), source.getMinutes());
};

export const isToday = (date: Date | null) => {
  if (!date) return false;
  const today = new Date();
  return (
    date.getDate() === today.getDate() &&
    date.getMonth() === today.getMonth() &&
    date.getFullYear() === today.getFullYear()
  );
};

export const generateCalendar = (currentMonth) => {
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDay = firstDay.getDay();

  const days = [];

  for (let i = 0; i < startingDay; i++) {
    days.push(null);
  }

  for (let i = 1; i <= daysInMonth; i++) {
    days.push(new Date(year, month, i));
  }

  return days;
};

// export const formatDate = (date) => {
//   if (!date) return "";
//   const options = {
//     weekday: "long",
//     year: "numeric",
//     month: "long",
//     day: "numeric",
//   };
//   return date.toLocaleDateString("en-US", options);
// };

export const formatDate = (date: string | Date, pattern: string) => {
  if (!date) return "";
  return moment(date).format(pattern);
};

export const formatNumber = (num) => {
  return Number(num) % 1 === 0 ? parseInt(num) : Number(num);
};

export const transformSlots = (data) => {
  return Object.entries(data).map(([date, slots]) => ({
    date,
    slot: slots,
  }));
};

export const timeFormat = (time) => {
  return time.length > 5 ? time.slice(0, 5) : time;
};

export const getUnmatchedSlots = (firstArr: any[], secondArr: any[]) => {
  return secondArr?.flatMap((event) => {
    const matchedDate = firstArr?.find((f) => f.date === event.date);

    if (!matchedDate) {
      return event.slots?.filter((slot) => !slot.booked);
    }

    const unmatchedSlots = event.slots?.filter((slot) => {
      if (slot.booked) return false;
      const slotTime = slot.start_time?.slice(0, 5);
      return !matchedDate.slot?.includes(slotTime);
    });

    return unmatchedSlots;
  });
};

export const formatTime = (minutes) => {
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    if (remainingMinutes === 0) {
      return `${hours} Hr${hours > 1 ? "s" : ""}`;
    } else {
      return `${hours} Hr${hours > 1 ? "s" : ""} ${remainingMinutes} Min${
        remainingMinutes > 1 ? "s" : ""
      }`;
    }
  } else {
    return `${minutes} Min${minutes > 1 ? "s" : ""}`;
  }
};

export const formatTimeRange = (date, time, intervalMinutes) => {
  // Combine date + time into one datetime string
  const start = moment(`${date} ${time}`, "YYYY-MM-DD HH:mm:ss");
  const end = moment(start).add(intervalMinutes, "minutes");

  return `${start.format("MMMM D, YYYY")} at ${start.format(
    "h:mm A"
  )} - ${end.format("h:mm A")}`;
};

export const getFirstDayOfMonth = (year, month) => {
  return new Date(year, month, 1).getDay();
};

export const getDaysInMonth = (year, month) => {
  return new Date(year, month + 1, 0).getDate();
};

export const isPastEvent = (event) => {
  const end = new Date(`${event.end_date}T${event.end_time}`);
  const now = new Date();
  return end < now;
};

export const isOngoingEvent = (event) => {
  const start = new Date(`${event.start_date}T${event.start_time}`);
  const end = new Date(`${event.end_date}T${event.end_time}`);
  const now = new Date();
  return now >= start && now <= end;
};

export const isFutureEvent = (event) => {
  const start = new Date(`${event.start_date}T${event.start_time}`);
  const now = new Date();
  return start > now;
};

export const extractZoomMeetingId = (url) => {
  if (!url || typeof url !== "string") return null;

  // try using the URL API if it's an absolute URL
  try {
    const u = new URL(url);

    // common pattern: /j/<meetingId>  (meetingId can include hyphens)
    let m = u.pathname.match(/\/j\/([0-9\-]+)/);
    if (m && m[1]) return m[1].replace(/\D/g, ""); // strip non-digits

    // sometimes meeting id sits directly in path segments (rare)
    m =
      u.pathname.match(/\/meeting\/([0-9\-]+)/) ||
      u.pathname.match(/\/m\/([0-9\-]+)/);
    if (m && m[1]) return m[1].replace(/\D/g, "");

    // fallback: look for a long digit sequence anywhere (9-13 digits)
    m = url.match(/([0-9]{9,13})/);
    return m ? m[1] : null;
  } catch (err) {
    // If URL() failed (maybe a partial string), fall back to regex on raw string
    let m = url.match(/\/j\/([0-9\-]+)/);
    if (m && m[1]) return m[1].replace(/\D/g, "");
    m = url.match(/([0-9]{9,13})/);
    return m ? m[1] : null;
  }
};

// export const buildFormData = (data: Record<string, any>): FormData => {
//   const formData = new FormData();

//   Object.entries(data).forEach(([key, value]) => {
//     if (value === null || value === undefined) return;

//     // Arrays
//     if (Array.isArray(value)) {
//       if (value.length === 0) return;
//       // For arrays, send as JSON string to maintain array format
//       formData.append(key, JSON.stringify(value));
//     }
//     // Files / Blobs
//     else if (value instanceof File || value instanceof Blob) {
//       formData.append(key, value);
//     }
//     // Objects → stringify
//     else if (typeof value === "object") {
//       formData.append(key, JSON.stringify(value));
//     }
//     // Primitives
//     else {
//       formData.append(key, String(value));
//     }
//   });

//   return formData;
// };

export const buildFormData = (data: Record<string, any>): FormData => {
  const formData = new FormData();

  Object.entries(data).forEach(([key, value]) => {
    // null or undefined → send as null
    if (value === null || value === undefined) {
      formData.append(key, "null");
    }

    // Arrays
    else if (Array.isArray(value)) {
      formData.append(key, JSON.stringify(value)); // [] or [1,2]
    }

    // Files / Blobs
    else if (value instanceof File || value instanceof Blob) {
      formData.append(key, value);
    }

    // Objects
    else if (typeof value === "object") {
      formData.append(key, JSON.stringify(value));
    }

    // Primitives
    else {
      formData.append(key, String(value));
    }
  });

  return formData;
};

export const getTimeZone = (time) => {
  const tz = time.split(")")[1].trim();
  return tz;
};

export const getTime = (startDate, startTime) => {
  const date = new Date(startDate);
  const time = new Date(startTime);

  // Extract date components from the first date
  const year = date.getFullYear();
  const month = date.getMonth();
  const day = date.getDate();

  // Extract time components from the second date
  const hours = time.getHours();
  const minutes = time.getMinutes();
  const seconds = time.getSeconds();
  const milliseconds = time.getMilliseconds();

  // Create new date with combined values
  const combinedDate = new Date(
    year,
    month,
    day,
    hours,
    minutes,
    seconds,
    milliseconds
  );
  return combinedDate;
};

export const extractTimeFromDateTime = (dateTimeString) => {
  if (!dateTimeString) return null;

  const timeMatch = dateTimeString.match(/(\d{1,2}):(\d{2}):(\d{2})/);
  if (timeMatch) {
    const [hours, minutes, seconds] = timeMatch[0].split(":").map(Number);
    const timeDate = new Date();
    timeDate.setHours(hours, minutes, seconds, 0);
    return timeDate;
  }

  return null;
};

export const formatToINR = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0, // Remove decimal places
  }).format(amount);
};

export const commonDateFormat = (date) => {
  if (date) {
    return moment(date).format("DD-MM-YYYY");
  } else {
    return "";
  }
};

export const backendDateFormat = (date) => {
  if (date) {
    return moment(date).format("YYYY-MM-DD");
  } else {
    return "";
  }
};

export const formatPhoneNumber = (phone) => {
  if (!phone) return "";

  const cleaned = phone.toString().replace(/\D/g, "");

  if (cleaned.startsWith("91") && cleaned.length === 12) {
    return `+91 ${cleaned.slice(2, 7)} ${cleaned.slice(7)}`;
  }

  if (cleaned.length === 10) {
    return `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
  }

  return phone;
};

export const formatToINRS = (price: number | string): string => {
  const numericPrice = typeof price === "string" ? parseFloat(price) : price;

  if (isNaN(numericPrice)) return "Price not available";

  if (numericPrice >= 10000000) {
    const crValue = numericPrice / 10000000;
    return `₹${crValue % 1 === 0 ? crValue.toFixed(0) : crValue.toFixed(1)} Cr`;
  } else if (numericPrice >= 100000) {
    const lValue = numericPrice / 100000;
    return `₹${lValue % 1 === 0 ? lValue.toFixed(0) : lValue.toFixed(1)} L`;
  } else if (numericPrice >= 1000) {
    const kValue = numericPrice / 1000;
    return `₹${kValue % 1 === 0 ? kValue.toFixed(0) : kValue.toFixed(1)}K`;
  } else {
    return `₹${numericPrice.toLocaleString("en-IN")}`;
  }
};

export const formatPriceRange = (
  minPrice: number | string | null,
  maxPrice: number | string | null
): string => {
  if (minPrice === null && maxPrice === null) {
    return "Price on request";
  }

  if (minPrice === null) {
    return `Max: ${formatToINRS(maxPrice)}`;
  }

  if (maxPrice === null) {
    return `Min: ${formatToINRS(minPrice)}`;
  }

  const numericMin =
    typeof minPrice === "string" ? parseFloat(minPrice) : minPrice;
  const numericMax =
    typeof maxPrice === "string" ? parseFloat(maxPrice) : maxPrice;

  if (isNaN(numericMin) || isNaN(numericMax)) return "Contact for price";

  const formattedMin = formatToINRS(numericMin).replace("₹", "");
  const formattedMax = formatToINRS(numericMax).replace("₹", "");

  return `${formattedMin} - ${formattedMax}`;
};

export const parseApiError = (error: any): string => {
  if (error?.response?.data?.error) {
    const serverError = error.response.data.error;

    // Handle MySQL duplicate entry errors
    if (serverError.includes("Duplicate entry")) {
      if (serverError.includes("email")) {
        const emailMatch = serverError.match(/'([^']+)' for key/);
        const email = emailMatch ? emailMatch[1] : "this email";
        return `Email '${email}' is already registered. Please use a different email.`;
      }
      if (serverError.includes("username")) {
        return "This username is already taken. Please choose a different one.";
      }
      return "Duplicate entry detected. This data already exists.";
    }

    // Return the clean error message
    return serverError;
  }

  if (error?.message?.includes("Network Error")) {
    return "Network error. Please check your connection.";
  }

  return "An error occurred. Please try again.";
};

export const formatScheduleDateTime = (date, time) => {
  const d = new Date(date);

  if (time) {
    const [hours, minutes] = time.split(":");
    d.setHours(hours);
    d.setMinutes(minutes);
  }

  return d.toLocaleString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

export const formatOptions = (lists) => {
  return lists?.flatMap((item) => {
      const children =
          item?.node?.children?.edges?.map((child) => ({
              value: child?.node?.id,
              label: `-- ${child?.node?.name}`,
          })) || [];
      return [{ value: item?.node?.id, label: item?.node?.name }, ...children];
  });
};
