import { useCallback, useEffect, useState } from "react";
import api from "../services/api";
import { AuthContext } from "./useAuth";

function extractUser(response) {
  return (
    response.data?.user ??
    response.data?.data?.user ??
    response.data?.data ??
    null
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    try {
      const response = await api.get("/auth/me");
      const currentUser = extractUser(response);
      setUser(currentUser);
      return currentUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function loadCurrentUser() {
      try {
        const response = await api.get("/auth/me");
        if (active) {
          setUser(extractUser(response));
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadCurrentUser();

    return () => {
      active = false;
    };
  }, []);

  const register = async (userData) => {
    const response = await api.post("/auth/register", userData);
    const registeredUser = extractUser(response);

    if (registeredUser) {
      setUser(registeredUser);
    } else {
      await refreshUser();
    }

    return response.data;
  };

  const login = async (credentials) => {
    const response = await api.post("/auth/login", credentials);
    const loggedInUser = extractUser(response);

    if (loggedInUser) {
      setUser(loggedInUser);
    } else {
      await refreshUser();
    }

    return response.data;
  };

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        register,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
