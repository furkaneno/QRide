export const SITE = {
  name: "QRide",
  tagline: "Stay reachable without revealing your phone number.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "hello@example.com",
  experimentalUsernameLink: process.env.NEXT_PUBLIC_ENABLE_EXPERIMENTAL_USERNAME_LINK === "true",
} as const;

export type Lang = "en" | "tr";

export const PRESET_MESSAGES: { id: string; en: string; tr: string }[] = [
  { id: "blocking-exit", en: "Your vehicle is blocking the exit. Could you please move it?", tr: "Aracınız çıkışı kapatıyor. Rica etsem aracınızı alabilir misiniz?" },
  { id: "lights-on", en: "Your headlights appear to be on.", tr: "Aracınızın farları açık görünüyor." },
  { id: "urgent", en: "There is an urgent situation involving your vehicle.", tr: "Aracınızla ilgili acil bir durum var." },
  { id: "blocking-parking", en: "Your vehicle is blocking my parking space.", tr: "Aracınız park yerimi kapatıyor." },
  { id: "inform", en: "I would like to inform you about something regarding your vehicle.", tr: "Aracınızla ilgili sizi bilgilendirmek istediğim bir konu var." },
];

export const MAX_CUSTOM_MESSAGE = 300;
export const TRANSFER_VALIDITY_DAYS = 7;
