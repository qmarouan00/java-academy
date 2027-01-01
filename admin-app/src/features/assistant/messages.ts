import { defineMessages } from "@/core/i18n";

export const messages = defineMessages({
  fr: {
    suggestions: ["Résume l'état de la plateforme en 5 lignes", "Y a-t-il des comptes ou des IP suspects ?", "Quelles fonctionnalités échouent le plus ?", "Quels sujets de cours sont les moins terminés ?"],
    httpError: (s: number) => `Erreur ${s}`, interrupted: "Connexion interrompue.", welcome: "Posez une question sur le trafic, les utilisateurs, la sécurité ou les erreurs. L'assistant lit les données en direct ; il ne modifie rien sans votre confirmation.",
    keyPlaceholder: "Clé Groq personnelle (facultative, gardée le temps de la session)", keyAria: "Clé Groq", keyToggle: "Clé Groq personnelle", question: "Votre question…", questionAria: "Votre question",
    stop: "Arrêter", send: "Envoyer", replyAria: "Réponse de l'assistant", analysing: "Analyse en cours…", proposed: "Actions proposées (à confirmer)", runTitle: "Exécuter cette action ?",
    runDesc: (label: string) => `${label}. Proposée par l'assistant, enregistrée dans le journal d'audit.`, run: "Exécuter", done: "Action exécutée", notApplied: "L'action n'a pas été appliquée.",
    // action labels (the server's own [ACTION:…] tags, displayed before confirmation)
    aBlockEmail: (v: string) => `Bloquer l'e-mail ${v}`, aBlockIp: (v: string) => `Bloquer l'IP ${v}`, aUnblockEmail: (v: string) => `Débloquer l'e-mail ${v}`, aUnblockIp: (v: string) => `Débloquer l'IP ${v}`,
    aDisconnect: (v: string) => `Déconnecter ${v}`, aService: (v: string, on: boolean) => `${on ? "Activer" : "Désactiver"} le service ${v}`, aFlag: (v: string, on: boolean) => `${on ? "Activer" : "Désactiver"} l'option ${v}`,
    aBanner: (level: string, text: string) => `Afficher la bannière (${level}) : « ${text} »`, aWal: "Compacter la base analytique", aPowerOff: "Mettre la plateforme hors ligne", aPowerOn: "Remettre la plateforme en ligne",
    aRestart: "Redémarrer le serveur", reasonEmail: "Bloqué via l'assistant IA", reasonIp: "IP bloquée via l'assistant IA",
  },
  en: {
    suggestions: ["Summarise the platform status in 5 lines", "Are there any suspicious accounts or IPs?", "Which features fail the most?", "Which course topics are completed the least?"],
    httpError: (s: number) => `Error ${s}`, interrupted: "Connection interrupted.", welcome: "Ask about traffic, users, security or errors. The assistant reads live data; it changes nothing without your confirmation.",
    keyPlaceholder: "Personal Groq key (optional, kept for this session)", keyAria: "Groq key", keyToggle: "Personal Groq key", question: "Your question…", questionAria: "Your question",
    stop: "Stop", send: "Send", replyAria: "Assistant reply", analysing: "Analysing…", proposed: "Proposed actions (to confirm)", runTitle: "Run this action?",
    runDesc: (label: string) => `${label}. Proposed by the assistant, recorded in the audit log.`, run: "Run", done: "Action done", notApplied: "The action was not applied.",
    aBlockEmail: (v: string) => `Block email ${v}`, aBlockIp: (v: string) => `Block IP ${v}`, aUnblockEmail: (v: string) => `Unblock email ${v}`, aUnblockIp: (v: string) => `Unblock IP ${v}`,
    aDisconnect: (v: string) => `Disconnect ${v}`, aService: (v: string, on: boolean) => `${on ? "Enable" : "Disable"} service ${v}`, aFlag: (v: string, on: boolean) => `${on ? "Enable" : "Disable"} option ${v}`,
    aBanner: (level: string, text: string) => `Show the banner (${level}): "${text}"`, aWal: "Compact the analytics database", aPowerOff: "Take the platform offline", aPowerOn: "Bring the platform back online",
    aRestart: "Restart the server", reasonEmail: "Blocked via the AI assistant", reasonIp: "IP blocked via the AI assistant",
  },
});

export type AssistantMessages = (typeof messages)["fr"];
