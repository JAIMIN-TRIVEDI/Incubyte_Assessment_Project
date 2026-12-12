import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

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
    refreshUser();
  }, [refreshUser]);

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

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
