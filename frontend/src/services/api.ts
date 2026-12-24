export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string) || "http://localhost:5000/api";

export const AUTH_TOKEN_STORAGE_KEY = "erp_auth_token";

export function getStoredAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
}

let activeRequests = 0;
let lastServerBuildId: string | null = null;

function updateLoading(delta: number) {
  activeRequests += delta;
  if (activeRequests < 0) activeRequests = 0;
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("api-loading-state", { detail: activeRequests > 0 })
    );
  }
}

export async function apiRequest<T = any>(
  path: string, 
  options?: RequestInit
): Promise<T> {
  updateLoading(1);
  try {
    const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
    
    // Set default Content-Type header only for JSON payloads
    const headers = new Headers(options?.headers);
    if (options?.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    // Attach Bearer token if available
    const token = getStoredAuthToken();
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const res = await fetch(url, {
      ...options,
      cache: "no-store",
      headers,
    });

    const serverBuildId = res.headers.get("X-Server-Build-Id");
    if (serverBuildId) {
      if (lastServerBuildId && lastServerBuildId !== serverBuildId && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("server:build-changed"));
      }
      lastServerBuildId = serverBuildId;
    }

    if (!res.ok) {
      if (
        res.status === 401 &&
        !path.startsWith("/auth/login") &&
        !path.startsWith("/auth/register") &&
        typeof window !== "undefined"
      ) {
        window.dispatchEvent(new CustomEvent("auth:unauthorized"));
      }
      const errText = await res.text();
      let errMsg = "API request failed";
      try {
        const parsed = JSON.parse(errText);
        errMsg = parsed.message || errMsg;
      } catch {
        errMsg = errText || errMsg;
      }
      throw new Error(errMsg);
    }

    return res.json() as Promise<T>;
  } finally {
    updateLoading(-1);
  }
}

export function uploadFileWithProgress<T = any>(
  path: string,
  formData: FormData,
  onProgress?: (percent: number) => void
): Promise<T> {
  return new Promise((resolve, reject) => {
    updateLoading(1);
    const xhr = new XMLHttpRequest();
    const url = `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;

    xhr.open("POST", url, true);
    const token = getStoredAuthToken();
    if (token) {
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    }

    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          onProgress(percent);
        }
      };
    }

    xhr.onload = () => {
      updateLoading(-1);
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText);
          resolve(parsed as T);
        } catch {
          resolve(xhr.responseText as unknown as T);
        }
      } else {
        let errMsg = "Upload failed";
        try {
          const parsed = JSON.parse(xhr.responseText);
          errMsg = parsed.message || errMsg;
        } catch {
          const preMatch = xhr.responseText.match(/<pre>([^<]+)<\/pre>/i);
          if (preMatch) {
            errMsg = `${preMatch[1].trim()} - Please restart the backend server so it loads the new upload routes.`;
          } else {
            errMsg = xhr.status === 404
              ? "Endpoint not found (404). Please restart your backend server."
              : xhr.responseText || errMsg;
          }
        }
        reject(new Error(errMsg));
      }
    };

    xhr.onerror = () => {
      updateLoading(-1);
      reject(new Error("Network error during file upload"));
    };

    xhr.send(formData);
  });
}

export const api = {
  get: <T = any>(path: string, params?: URLSearchParams | Record<string, string>) => {
    let queryStr = "";
    if (params) {
      const searchParams = params instanceof URLSearchParams ? params : new URLSearchParams(params);
      queryStr = `?${searchParams.toString()}`;
    }
    return apiRequest<T>(`${path}${queryStr}`, { method: "GET" });
  },
  post: <T = any>(path: string, body?: any, options?: Omit<RequestInit, "method" | "body">) => {
    const requestBody = body instanceof FormData ? body : body ? JSON.stringify(body) : undefined;
    return apiRequest<T>(path, {
      ...options,
      method: "POST",
      body: requestBody,
    });
  },
  patch: <T = any>(path: string, body?: any, options?: Omit<RequestInit, "method" | "body">) => {
    const requestBody = body instanceof FormData ? body : body ? JSON.stringify(body) : undefined;
    return apiRequest<T>(path, {
      ...options,
      method: "PATCH",
      body: requestBody,
    });
  },
  delete: <T = any>(path: string, options?: Omit<RequestInit, "method">) => {
    return apiRequest<T>(path, {
      ...options,
      method: "DELETE",
    });
  },
  upload: <T = any>(path: string, formData: FormData, onProgress?: (percent: number) => void) => {
    return uploadFileWithProgress<T>(path, formData, onProgress);
  },
};
