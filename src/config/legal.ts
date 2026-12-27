import { siteConfig } from '@/config/site';
import type { Locale } from '@/i18n/config';
import { CONSENT_DAYS } from '@/lib/consent';

// Starter templates, not legal advice. Replace these details and review both translations,
// including billing, subprocessors, retention and consumer rights, before publishing.
export const legalConfig = {
  publisher: siteConfig.fullName,
  registration:
    '[Company type, capital, registration and VAT numbers / Forme, capital, RCS et TVA]',
  address: '[Registered address / Siège social]',
  director: siteConfig.author,
  hosting: '[Hosting provider, address and phone / Hébergeur, adresse et téléphone]',
  email: 'contact@example.com',
  updated: '2026-12-27',
};

export const legalSlugs = ['legal', 'terms', 'privacy', 'cookies'] as const;
export type LegalSlug = (typeof legalSlugs)[number];
type Policy = { title: string; sections: [heading: string, text: string][] };
type LegalCopy = Record<LegalSlug, Policy> & {
  updated: string;
  contact: string;
  navigation: string;
};
const company = legalConfig;

export const legalCopy: Record<Locale, LegalCopy> = {
  en: {
    updated: 'Last updated',
    contact: 'Contact',
    navigation: 'Legal information',
    legal: {
      title: 'Legal notice',
      sections: [
        [
          'Publisher',
          `${company.publisher} publishes ${siteConfig.name}. ${company.registration}. Registered office: ${company.address}.`,
        ],
        ['Publication director', company.director],
        ['Hosting', company.hosting],
        [
          'Intellectual property',
          'The site’s content and trademarks belong to their respective owners. Separate open-source licenses continue to apply to the code they cover.',
        ],
      ],
    },
    terms: {
      title: 'Terms of use and sale',
      sections: [
        [
          'Using the service',
          `These terms govern your use of ${siteConfig.name} and purchases from ${company.publisher}. Protect your account, use the service lawfully and upload only content you have the right to share.`,
        ],
        [
          'Orders and prices',
          'Review the plan, billing interval, currency, applicable taxes and total at checkout before confirming a paid subscription. Payment is processed by Stripe. Paid features become available after payment is confirmed.',
        ],
        [
          'Renewal and cancellation',
          'Subscriptions renew at the selected interval until cancelled. Manage renewal in the billing portal before the next payment. Access continues until the end of the paid period unless stated otherwise at checkout.',
        ],
        [
          'Withdrawal, refunds and disputes',
          'Contact us with your order reference to request withdrawal, a refund or help with a dispute. Mandatory consumer rights, including applicable withdrawal periods and legal guarantees, are unaffected.',
        ],
      ],
    },
    privacy: {
      title: 'Privacy policy',
      sections: [
        [
          'Controller and purposes',
          `${company.publisher} uses account, subscription and uploaded data to provide the service under your contract. We process billing records to meet legal obligations and security logs to protect the service against abuse.`,
        ],
        [
          'Optional analytics',
          'Only with your permission, we record the page path, referring site and a daily pseudonymous identifier derived from the IP address and browser information. The page-view record does not contain the original IP address.',
        ],
        [
          'Recipients and retention',
          'Authorized staff and providers of hosting, email and payments process data as needed for these purposes. Account data is kept for the life of the account, subject to legal retention and dispute resolution requirements.',
        ],
        [
          'Your rights',
          'You can withdraw consent at any time. Contact us to request access, correction, deletion, portability, restriction or objection. You may also complain to your data protection authority.',
        ],
      ],
    },
    cookies: {
      title: 'Cookie policy',
      sections: [
        [
          'Essential storage',
          `Session cookies support sign-in and security. Your chosen language is stored for one year and your theme in local storage until cleared. The app-consent cookie remembers acceptance or refusal for ${CONSENT_DAYS} days.`,
        ],
        [
          'Analytics',
          'If enabled and accepted, audience measurement counts page views without setting a visitor ID cookie. We respect Do Not Track and Global Privacy Control signals.',
        ],
        [
          'Marketing',
          'Campaign tracking requires separate permission. This installation includes no advertising cookies by default.',
        ],
        [
          'Changing your choice',
          'Use the preferences below or in the footer to withdraw permission for future tracking. Clearing site cookies also resets your choice.',
        ],
      ],
    },
  },
  fr: {
    updated: 'Mise à jour',
    contact: 'Contact',
    navigation: 'Informations légales',
    legal: {
      title: 'Mentions légales',
      sections: [
        [
          'Éditeur',
          `${company.publisher} édite ${siteConfig.name}. ${company.registration}. Siège social : ${company.address}.`,
        ],
        ['Direction de la publication', company.director],
        ['Hébergement', company.hosting],
        [
          'Propriété intellectuelle',
          'Les contenus et marques du site appartiennent à leurs titulaires respectifs. Les licences open source restent applicables au code qu’elles couvrent.',
        ],
      ],
    },
    terms: {
      title: 'Conditions générales d’utilisation et de vente',
      sections: [
        [
          'Utilisation du service',
          `Les présentes conditions encadrent l’utilisation de ${siteConfig.name} et vos achats auprès de ${company.publisher}. Protégez votre compte, respectez la loi et ne partagez que les contenus pour lesquels vous disposez des droits nécessaires.`,
        ],
        [
          'Commande et prix',
          'Avant de confirmer un abonnement payant, vérifiez l’offre, la périodicité, la devise, les taxes applicables et le montant total affichés. Stripe traite le paiement. Les fonctions payantes sont activées après confirmation du paiement.',
        ],
        [
          'Renouvellement et résiliation',
          'L’abonnement est reconduit à la fréquence choisie jusqu’à résiliation. Gérez le renouvellement depuis le portail de facturation avant la prochaine échéance. Sauf indication contraire lors de la commande, l’accès reste actif jusqu’à la fin de la période payée.',
        ],
        [
          'Rétractation, remboursement et litiges',
          'Contactez-nous avec la référence de votre commande pour vous rétracter, demander un remboursement ou signaler un litige. Les droits impératifs des consommateurs, notamment les délais de rétractation applicables et les garanties légales, restent acquis.',
        ],
      ],
    },
    privacy: {
      title: 'Politique de confidentialité',
      sections: [
        [
          'Responsable et finalités',
          `${company.publisher} traite vos données de compte, d’abonnement et vos fichiers pour exécuter le contrat. Nous traitons les justificatifs de facturation pour respecter nos obligations légales et les journaux de sécurité pour prévenir les abus.`,
        ],
        [
          'Mesure d’audience facultative',
          'Avec votre accord uniquement, nous enregistrons le chemin de la page, le site référent et un identifiant pseudonyme quotidien dérivé de l’adresse IP et des informations du navigateur. L’adresse IP d’origine n’est pas conservée dans les pages vues.',
        ],
        [
          'Destinataires et conservation',
          'Le personnel habilité et les prestataires d’hébergement, d’envoi de courriels et de paiement traitent les données nécessaires à ces finalités. Les données du compte sont conservées pendant sa durée de vie, sous réserve des obligations légales et du règlement des litiges.',
        ],
        [
          'Vos droits',
          'Vous pouvez retirer votre consentement à tout moment. Contactez-nous pour exercer vos droits d’accès, de rectification, d’effacement, de portabilité, de limitation et d’opposition. Vous pouvez également saisir votre autorité de protection des données, notamment la CNIL en France.',
        ],
      ],
    },
    cookies: {
      title: 'Politique de cookies',
      sections: [
        [
          'Stockage essentiel',
          `Les cookies de session assurent la connexion et la sécurité. Votre langue est mémorisée un an et votre thème dans le stockage local jusqu’à son effacement. Le cookie app-consent conserve votre accord ou votre refus pendant ${CONSENT_DAYS} jours.`,
        ],
        [
          'Mesure d’audience',
          'Si cette fonction est activée et acceptée, nous comptons les pages vues sans cookie d’identification du visiteur. Nous respectons les signaux Do Not Track et Global Privacy Control.',
        ],
        [
          'Marketing',
          'La mesure des campagnes nécessite une autorisation distincte. Aucun cookie publicitaire n’est installé par défaut.',
        ],
        [
          'Modifier vos choix',
          'Utilisez les préférences ci-dessous ou en pied de page pour retirer votre autorisation pour les visites futures. Effacer les cookies du site réinitialise aussi vos choix.',
        ],
      ],
    },
  },
};
