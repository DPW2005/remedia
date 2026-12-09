import type { Role } from "@prisma/client";
import "next-auth/jwt";

declare module "next-auth" {
  interface User {
    id: string;
    identifiant: string;
    nom: string;
    prenom: string;
    role: Role;
    doitChangerMotDePasse: boolean;
    sessionDbId: string;
  }

  interface Session {
    user: {
      id: string;
      identifiant: string;
      nom: string;
      prenom: string;
      role: Role;
      doitChangerMotDePasse: boolean;
      sessionDbId: string;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    uid?: string;
    identifiant?: string;
    nom?: string;
    prenom?: string;
    role?: Role;
    doitChangerMotDePasse?: boolean;
    sessionDbId?: string;
  }
}
