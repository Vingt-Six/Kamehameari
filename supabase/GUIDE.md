# Activer les comptes

Déjà fait : le projet `kamehameari`, sa base (`installation.sql`) et un premier code d'invitation.
Tout le monde peut s'inscrire ; les 1046 mots s'ouvrent avec un code d'invitation, les kana et les signes sont libres.
D'ici la fin de l'étape 4, l'app marche en local, sans compte.

1. **Inscription par e-mail** : https://supabase.com/dashboard/project/nluostjrmbeqvjcbgeym/auth/providers
   - « Allow new users to sign up » : activé. Connexions anonymes : désactivées.
   - Dans le fournisseur Email : désactiver « Confirm email ». L'envoi d'e-mails gratuit de Supabase ne marche
     que pour les membres de l'équipe : avec la confirmation, les amis ne pourraient pas s'inscrire.
2. **Adresse de l'app** : https://supabase.com/dashboard/project/nluostjrmbeqvjcbgeym/auth/url-configuration
   - Site URL : `http://localhost:5273/`
   - Redirect URLs, ajouter : `http://localhost:5273/**`
   En ligne, Site URL devient `https://kamehameari.com/`, et on ajoute la même adresse dans Redirect URLs.
3. **Google**
   - https://console.cloud.google.com/auth/overview : créer un projet, nom de l'app, e-mail de contact, audience « External ».
   - https://console.cloud.google.com/auth/audience : publier l'app (« In production »), sinon seuls les testeurs listés peuvent entrer.
   - https://console.cloud.google.com/auth/clients/create : type « Web application »
     - Authorized JavaScript origins : `http://localhost:5273` et `https://kamehameari.com`
     - Authorized redirect URIs : `https://nluostjrmbeqvjcbgeym.supabase.co/auth/v1/callback`
   - Copier Client ID et Client Secret ici, puis activer Google :
     https://supabase.com/dashboard/project/nluostjrmbeqvjcbgeym/auth/providers?provider=Google
   Le bouton Google apparaît tout seul dans l'app une fois activé.
4. **Envoyer le livre** dans l'espace privé (environ 60 Mo), depuis le dossier du projet :
   `node outils/envoyer-contenu.mjs`
   Le script demande la clé **secrète** (`sb_secret_...`) : https://supabase.com/dashboard/project/nluostjrmbeqvjcbgeym/settings/api-keys
   Elle reste invisible et n'est pas enregistrée. À la fin, l'app passe toute seule en mode comptes.

La clé secrète et le Client Secret ne vont ni dans un fichier, ni dans un message, ni sur GitHub.

## Le domaine kamehameari.com
D'abord l'ajouter dans GitHub (Settings > Pages > Custom domain), ensuite seulement dans Cloudflare (DNS > Records),
toujours avec le nuage gris (« DNS only ») :

| Type | Name | Content |
|---|---|---|
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | vingt-six.github.io |

Quand GitHub a créé le certificat : cocher « Enforce HTTPS ».

## Les codes d'invitation
Table `invitations` : https://supabase.com/dashboard/project/nluostjrmbeqvjcbgeym/editor
- Changer un code : les personnes déjà entrées gardent l'accès, l'ancien code ne marche plus.
- Supprimer une ligne : toutes les personnes entrées avec ce code perdent l'accès.
- Un code : 8 à 32 lettres majuscules ou chiffres.

## Plus tard
- Mot de passe oublié : pas de lien par e-mail tant qu'aucun service d'envoi (SMTP) n'est branché.
- Après une correction de traduction : `node outils/envoyer-contenu.mjs --textes`
- Pour revenir au mode local : supprimer le fichier `.env`.
