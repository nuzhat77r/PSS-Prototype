import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { setSession } from "@/ibe/member";

type User = { name: string; memberId: string; email: string };
const KEY = "ss-auth-user";

interface AuthContextType {
  isLoggedIn: boolean;
  user: { name: string; memberId: string; email: string } | null;
  login: (memberId: string) => void;
  /** Sign in as a real SkyStar member (after the booking API has checked them). */
  loginAs: (user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  isLoggedIn: false,
  user: null,
  login: () => {},
  loginAs: () => {},
  logout: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  // Kept for the browser tab, so a page reload doesn't sign the member out.
  const [user, setUser] = useState<AuthContextType["user"]>(() => { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch { return null; } });
  useEffect(() => { try { if (user) sessionStorage.setItem(KEY, JSON.stringify(user)); else sessionStorage.removeItem(KEY); } catch { /* storage blocked */ } }, [user]);

  const login = (_memberId: string) => {
    setUser({
      name: "Nuzhat Raisa",
      memberId: "SKYSTAR 8735793897",
      email: "nuzhat.analyst@gmail.com",
    });
  };

  const logout = () => {
    setUser(null);
    setSession(null);
  };

  return (
    <AuthContext.Provider value={{ isLoggedIn: !!user, user, login, loginAs: setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
