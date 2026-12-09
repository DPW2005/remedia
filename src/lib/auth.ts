import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "./auth.config";
import {
  calculerVerrouillage,
  connexionSchema,
  estCompteVerrouille,
  extraireAdresseIp,
} from "./auth-security";
import { enregistrerLog } from "./audit";
import { formaterHeure } from "./dates";
import { getParametres } from "./parametres";
import { prisma } from "./prisma";

class ErreurAuthentification extends CredentialsSignin {
  constructor(code: string) {
    super();
    this.code = code;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        identifiant: { label: "Identifiant", type: "text" },
        motDePasse: { label: "Mot de passe", type: "password" },
      },
      async authorize(credentials, request) {
        const validation = connexionSchema.safeParse(credentials);
        if (!validation.success) {
          throw new ErreurAuthentification("CHAMPS_INVALIDES");
        }

        const { identifiant, motDePasse } = validation.data;
        const adresseIp = extraireAdresseIp(request.headers);
        const userAgent = request.headers.get("user-agent")?.slice(0, 300) ?? null;
        const maintenant = new Date();

        const utilisateur = await prisma.utilisateur.findUnique({
          where: { identifiant },
        });

        if (utilisateur && estCompteVerrouille(utilisateur.verrouilleJusqua, maintenant)) {
          await prisma.tentativeConnexion.create({
            data: { identifiantSaisi: identifiant, succes: false, adresseIp },
          });
          await enregistrerLog({
            utilisateurId: utilisateur.id,
            message: `Tentative de connexion refusée : compte « ${identifiant} » verrouillé`,
            api: "POST /api/auth/callback/credentials",
          });
          throw new ErreurAuthentification(
            `COMPTE_VERROUILLE:${formaterHeure(utilisateur.verrouilleJusqua!)}`,
          );
        }

        if (!utilisateur || !utilisateur.actif) {
          await prisma.tentativeConnexion.create({
            data: { identifiantSaisi: identifiant, succes: false, adresseIp },
          });
          if (utilisateur && !utilisateur.actif) {
            await enregistrerLog({
              utilisateurId: utilisateur.id,
              message: `Tentative de connexion sur le compte désactivé « ${identifiant} »`,
              api: "POST /api/auth/callback/credentials",
            });
            throw new ErreurAuthentification("COMPTE_INACTIF");
          }
          throw new ErreurAuthentification("IDENTIFIANTS_INVALIDES");
        }

        const motDePasseValide = await bcrypt.compare(motDePasse, utilisateur.motDePasseHash);

        if (!motDePasseValide) {
          const parametres = await getParametres();
          const etat = calculerVerrouillage({
            echecsActuels: utilisateur.echecsConsecutifs,
            maxEchecs: parametres.max_echecs_connexion,
            dureeVerrouillageMinutes: parametres.duree_verrouillage_minutes,
            maintenant,
          });

          await prisma.utilisateur.update({
            where: { id: utilisateur.id },
            data: {
              echecsConsecutifs: etat.nouveauxEchecs,
              verrouilleJusqua: etat.verrouilleJusqua,
            },
          });

          await prisma.tentativeConnexion.create({
            data: { identifiantSaisi: identifiant, succes: false, adresseIp },
          });

          if (etat.verrouille && etat.verrouilleJusqua) {
            await enregistrerLog({
              utilisateurId: utilisateur.id,
              message: `Verrouillage automatique du compte « ${identifiant} » après ${etat.nouveauxEchecs} échecs`,
              api: "POST /api/auth/callback/credentials",
            });
            throw new ErreurAuthentification(
              `COMPTE_VERROUILLE:${formaterHeure(etat.verrouilleJusqua)}`,
            );
          }

          throw new ErreurAuthentification("IDENTIFIANTS_INVALIDES");
        }

        // Connexion réussie : réinitialisation des échecs + création de session révocable en base
        const sessionDb = await prisma.$transaction(async (tx) => {
          await tx.utilisateur.update({
            where: { id: utilisateur.id },
            data: {
              echecsConsecutifs: 0,
              verrouilleJusqua: null,
              derniereConnexion: maintenant,
            },
          });

          await tx.tentativeConnexion.create({
            data: { identifiantSaisi: identifiant, succes: true, adresseIp },
          });

          return tx.session.create({
            data: {
              utilisateurId: utilisateur.id,
              dateDebut: maintenant,
              derniereActivite: maintenant,
              adresseIp,
              userAgent,
              revoquee: false,
            },
          });
        });

        await enregistrerLog({
          utilisateurId: utilisateur.id,
          message: `Connexion de « ${utilisateur.identifiant} »`,
          api: "POST /api/auth/callback/credentials",
        });

        return {
          id: utilisateur.id,
          identifiant: utilisateur.identifiant,
          nom: utilisateur.nom,
          prenom: utilisateur.prenom,
          role: utilisateur.role,
          doitChangerMotDePasse: utilisateur.doitChangerMotDePasse,
          sessionDbId: sessionDb.id,
        };
      },
    }),
  ],
  events: {
    async signOut(message) {
      if ("token" in message && message.token?.sessionDbId) {
        const sessionDbId = String(message.token.sessionDbId);
        const uid = message.token.uid ? String(message.token.uid) : null;
        const identifiant = message.token.identifiant ? String(message.token.identifiant) : "inconnu";
        await prisma.session.updateMany({
          where: { id: sessionDbId, revoquee: false },
          data: { revoquee: true },
        });
        await enregistrerLog({
          utilisateurId: uid,
          message: `Déconnexion de « ${identifiant} »`,
          api: "POST /api/auth/signout",
        });
      }
    },
  },
});
