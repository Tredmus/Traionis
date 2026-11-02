/**
 * Case studies.
 *
 * EVIDENCE RULES - these are load-bearing, not stylistic:
 *  - No invented clients, logos, testimonials, metrics, or outcomes.
 *  - Anything not yet supplied is TODO, never filled with something plausible.
 *  - `status` decides how a project is labelled. A build that no client ever
 *    adopted is never described as client work.
 *
 * This list is the gallery's content layer. Adding a project here adds a plate
 * to the descent - no layout work, no component surgery. The homepage shows
 * every entry with `inColumn`, in this order.
 *
 * MEDIA - `loop` and `phone` are captured from the live site itself (see
 * public/work/PROVENANCE.md), never mocked up.
 */

export type ProjectStatus =
  | "client"
  | "self-initiated"
  | "unadopted"
  /** Built, shipped, commercial arrangement not yet confirmed by Miroslav. */
  | "unconfirmed";

export interface CaseDecision {
  title: string;
  body: string;
}

/** A real capture of the real thing. Never a mock-up, never a rendering. */
export interface ProjectShot {
  src: string;
  width: number;
  height: number;
  alt: string;
}

/** A short silent screen recording of the live site, and its first frame. */
export interface ProjectLoop {
  src: string;
  poster: string;
  width: number;
  height: number;
}

export interface CaseStudy {
  slug: string;
  name: string;
  /** One line. What it is, for whom. */
  summary: string;
  /**
   * What this build honestly proves - different for each one, and the reason
   * a three-item gallery is not three of the same thing. Kept short enough to
   * read in the beam.
   */
  proves: string;
  status: ProjectStatus;
  /** Rendered label. Must match reality exactly. */
  statusLabel: string;
  year: string | null;
  stack: readonly string[];
  /** Public URL, when the thing is actually live and linkable. */
  live: { href: string; label: string } | null;
  shot: ProjectShot | null;
  /** What kind of build it is, in two or three words. Shown on the plate. */
  kind: string;
  loop: ProjectLoop | null;
  /** The live site's first screen on a phone. */
  phone: ProjectShot | null;
  /** Shown on the homepage gallery. */
  inColumn: boolean;
  /** Whether `/work/<slug>` has a real breakdown behind it. */
  caseStudy: boolean;
  /** The problem → decisions → what it does now structure. */
  problem: readonly string[];
  decisions: readonly CaseDecision[];
  outcome: readonly string[];
  /** TODO slots. Rendered only when populated - never as empty scaffolding. */
  metrics: readonly { label: string; value: string }[];
}

export const CASE_STUDIES: readonly CaseStudy[] = [
  {
    slug: "orvyx",
    name: "Orvyx",
    summary:
      "Product site for LifePod 72 - a sealed IP67 hard case built to keep someone alive for 72 hours.",
    // Confirmed by Miroslav: nothing about this build was technically hard.
    // It must never be written up as an engineering case study, and it carries
    // no invented decisions, constraints, or difficulty.
    proves:
      "A launch site in the client's own dark, engineered brand, shipped fast and live today.",
    status: "client",
    statusLabel: "Client project - live",
    year: null, // TODO(year): confirm the delivery date.
    stack: [],
    live: { href: "https://orvyx.tech/", label: "orvyx.tech" },
    kind: "Product site",
    loop: {
      src: "/work/orvyx-loop-v2.mp4",
      poster: "/work/orvyx-poster-v2.webp",
      width: 1280,
      height: 800,
    },
    phone: {
      src: "/work/orvyx-phone-v2.webp",
      width: 780,
      height: 1688,
      alt: "The Orvyx site on a phone: “Seventy-two hours. One case.” above the request-availability and open-the-case actions, with the sealed LifePod 72 case below.",
    },
    shot: {
      src: "/work/orvyx-poster-v2.webp",
      width: 1280,
      height: 800,
      alt: "The Orvyx site: “Seventy-two hours. One case.” beside the sealed LifePod 72 case, which a scan line passes over before the case opens to show its eight modules.",
    },
    inColumn: true,
    // Deliberately no breakdown page. There is no engineering story to tell
    // here, and inventing one would be the exact failure this file guards.
    caseStudy: false,
    problem: [],
    decisions: [],
    outcome: [],
    metrics: [],
  },
  {
    slug: "fastcat",
    name: "FastCat",
    summary:
      "A food delivery platform for Gabrovo, Bulgaria: the website and app customers order from, and the apps restaurants and couriers run on.",
    proves:
      "One brand on every screen of a live delivery service: ordering on the web and in the app, a restaurant app that prints to the POS terminal, and a driver app, with each order tracked live on a map.",
    // Facts confirmed by Miroslav (2026-11-02): client project, live at
    // fastcat.bg with real Gabrovo restaurants, taking real orders, paid by
    // card or cash. Traionis designed and built the FastCat frontend (website,
    // customer app, restaurant app, driver app) on a licensed ordering
    // platform. Write about what the product does and the frontend work only:
    // never claim the backend, dispatch, database or its tests. App store
    // availability is not claimed until the apps are actually published.
    status: "client",
    statusLabel: "Client project - live",
    year: null,
    stack: ["React", "React Native", "styled-components", "MapLibre"],
    live: { href: "https://www.fastcat.bg/", label: "fastcat.bg" },
    shot: {
      src: "/work/fastcat-poster-v2.webp",
      width: 1280,
      height: 800,
      alt: "The FastCat website: “Gabrovo's favourite places, delivered to your door” on a forest-green header with a lime wave, above dish categories and the restaurants in Gabrovo.",
    },
    kind: "Delivery platform",
    loop: {
      src: "/work/fastcat-loop-v2.mp4",
      poster: "/work/fastcat-poster-v2.webp",
      width: 1280,
      height: 800,
    },
    phone: {
      src: "/work/fastcat-phone-v2.webp",
      width: 780,
      height: 1688,
      alt: "FastCat on a phone: “Gabrovo's favourite places, delivered to your door” with the delivery address field, dish categories and the bottom tab bar.",
    },
    inColumn: true,
    caseStudy: true,
    problem: [
      "A delivery business in Gabrovo was launching its own food delivery service. It had to feel like one local brand people trust on every screen it touches: the website and app customers order from, the restaurant's tablet and POS terminal, and the courier's phone.",
    ],
    decisions: [
      {
        title: "One look on every screen",
        body: "FastCat's own identity - forest green and lime, Archivo type, its own icons and launch screens - runs through the customer website, the customer app, the restaurant app and the driver app, from the homepage and checkout to order tracking, account and help pages.",
      },
      {
        title: "Ordering shaped around the town",
        body: "Search opens on a map of Gabrovo with the restaurants pinned on it, or as a list. Customers choose delivery or pickup, can order from several restaurants at once, and follow each order live, courier included. Alcohol orders go through an age check.",
      },
      {
        title: "Apps for the kitchen and the road",
        body: "New orders ring like a phone call, even on a locked screen, so neither a busy kitchen nor a courier misses one. The restaurant app prints tickets on the POS terminal's built-in printer; the driver app shows the route on the map and a switch to go on or off shift.",
      },
    ],
    outcome: [
      "Live at fastcat.bg with local Gabrovo restaurants, taking real orders paid by card or cash. The website and customer app run in Bulgarian and English.",
    ],
    metrics: [],
  },
  {
    slug: "parkqui",
    name: "ParkQui",
    summary:
      "A full-stack parking marketplace for a 2,000-member community in Bulgaria.",
    proves:
      "Accounts and roles, map search over live listings, and the admin side that keeps a marketplace running.",
    // Confirmed by Miroslav: built for a founder, unpaid. Never labelled paid
    // client work; the arrangement and how it ended stay off the site.
    status: "unconfirmed",
    statusLabel: "Built for a founder",
    year: null, // TODO(year)
    stack: ["Next.js", "TypeScript", "Supabase", "Mapbox"],
    live: { href: "https://park-qui.vercel.app/", label: "park-qui.vercel.app" },
    kind: "Marketplace platform",
    loop: {
      src: "/work/parkqui-loop.mp4",
      poster: "/work/parkqui-poster.webp",
      width: 1280,
      height: 800,
    },
    phone: {
      src: "/work/parkqui-phone-390.webp",
      width: 780,
      height: 1688,
      alt: "ParkQui on a phone: “Your parking spot is waiting”, with find and offer actions and the 2 min, 100%, 24/7 panel.",
    },
    shot: {
      src: "/work/parkqui.webp",
      width: 1400,
      height: 641,
      alt: "The ParkQui site: a deep blue marketplace landing page in Bulgarian, with search and listing actions.",
    },
    // Out of the gallery since 2026-09-30: the project has stopped. The entry
    // stays so /work/parkqui keeps resolving until it is redirected.
    inColumn: false,
    caseStudy: true,
    // Facts confirmed by Miroslav (Facebook groups before; Supabase + Mapbox)
    // or visible on the live site itself (the two roles and what each can
    // do). Nothing here claims usage numbers or outcomes.
    problem: [
      "A 2,000-member community was finding and offering parking through Facebook group posts. Posts scroll away within hours, and nothing shows what is actually free near where you need to be.",
    ],
    decisions: [
      {
        title: "One platform, two roles",
        body: "Drivers and space owners share one account system, each with their own side of the product: owners publish slots and set when they are available, drivers find and book them in advance.",
      },
      {
        title: "Search on a real map",
        body: "Listings sit on a Mapbox map, so a driver searches by the place they need to be rather than scrolling a feed of posts.",
      },
      {
        title: "Accounts and data on Supabase",
        body: "Sign-in, profiles and the listings database run on one managed backend, which kept the build small without cutting corners on authentication.",
      },
    ],
    outcome: [
      "Live at park-qui.vercel.app. The public site is open to anyone; search, listings and the map sit behind sign-in.",
    ],
    metrics: [
      // TODO(metrics): leave empty unless real numbers exist. An empty array
      // renders nothing, which is correct. Do not invent percentages.
    ],
  },
  {
    slug: "popwrists",
    name: "PopWrists",
    // Both lines below are descriptions of what the live page itself says and
    // shows. Nothing here claims a client, a fee, or an outcome.
    summary:
      "Launch and waitlist site for an unofficial wrist adapter for the AP × Swatch Royal Pop.",
    proves:
      "Carried by type and colour, with one action: join the waitlist.",
    // Confirmed by Miroslav: in-house product concept.
    status: "self-initiated",
    statusLabel: "In-house product",
    year: null,
    stack: [],
    live: { href: "https://popwrists.vercel.app/", label: "popwrists.vercel.app" },
    kind: "Launch page",
    loop: {
      src: "/work/popwrists-loop.mp4",
      poster: "/work/popwrists-poster.webp",
      width: 1280,
      height: 800,
    },
    phone: {
      src: "/work/popwrists-phone-390.webp",
      width: 780,
      height: 1688,
      alt: "PopWrists on a phone: “The Royal Pop. Now on your wrist.” above the waitlist field and colourway dots.",
    },
    shot: {
      src: "/work/popwrists.webp",
      width: 1400,
      height: 641,
      alt: "The PopWrists site: oversized black and gradient type on a warm off-white ground, above a waitlist field.",
    },
    inColumn: true,
    caseStudy: false,
    problem: [],
    decisions: [],
    outcome: [],
    metrics: [],
  },
  // Morion Stones - built, never adopted. Its link and source are lost, so it
  // is not published rather than published without evidence. Restore it here
  // if either turns up; the gallery takes it without a layout change.
];

/** The homepage column, in declared order. */
export const COLUMN_PROJECTS = CASE_STUDIES.filter((project) => project.inColumn);

export function getCaseStudy(slug: string): CaseStudy | undefined {
  return CASE_STUDIES.find((project) => project.slug === slug);
}

/** Only projects with a real breakdown get a route. */
export function caseStudySlugs(): string[] {
  return CASE_STUDIES.filter((project) => project.caseStudy).map(
    (project) => project.slug,
  );
}

// ── Bulgarian ─────────────────────────────────────────────────────────────
// The same claims as above, in Bulgarian. Only the words change: status,
// media and links stay shared, so a translation can never drift from what
// the English says a project is.

type ProjectText = Pick<CaseStudy, "summary" | "proves" | "kind" | "problem" | "decisions" | "outcome"> & {
  shotAlt?: string;
  phoneAlt?: string;
};

const WORK_BG: Record<string, ProjectText> = {
  orvyx: {
    kind: "Продуктов сайт",
    summary:
      "Продуктов сайт за LifePod 72 - запечатан куфар с IP67 защита, създаден да опази човек жив в продължение на 72 часа.",
    proves:
      "Сайт за пускането на продукта в собствената тъмна, инженерна визия на клиента - изграден бързо и работещ и днес.",
    problem: [],
    decisions: [],
    outcome: [],
    shotAlt:
      "Сайтът на Orvyx: „Seventy-two hours. One case.“ до запечатания куфар LifePod 72, над който преминава сканираща линия, преди куфарът да се отвори и да покаже осемте си модула.",
    phoneAlt:
      "Сайтът на Orvyx на телефон: „Seventy-two hours. One case.“ над бутоните за запитване и отваряне на куфара, със запечатания LifePod 72 отдолу.",
  },
  fastcat: {
    kind: "Платформа за доставки",
    summary:
      "Платформа за доставка на храна в Габрово: сайтът и приложението, от които клиентите поръчват, и приложенията, с които работят ресторантите и куриерите.",
    proves:
      "Една марка на всеки екран на работеща услуга за доставки: поръчки от сайта и приложението, приложение за ресторанти, което печата на POS терминала, и приложение за куриери, със следене на всяка поръчка на живо върху карта.",
    problem: [
      "Бизнес за доставки в Габрово стартираше собствена услуга за доставка на храна. Тя трябваше да изглежда като една местна марка, на която хората имат доверие, на всеки екран: сайта и приложението, от които клиентите поръчват, таблета и POS терминала в ресторанта и телефона на куриера.",
    ],
    decisions: [
      {
        title: "Един облик на всеки екран",
        body: "Собствената идентичност на FastCat - тъмнозелено и лайм, шрифт Archivo, собствени икони и начални екрани - минава през клиентския сайт, клиентското приложение, приложението за ресторанти и това за куриери, от началната страница и поръчката до следенето на доставката, профила и помощните страници.",
      },
      {
        title: "Поръчване, съобразено с града",
        body: "Търсенето се отваря върху карта на Габрово с отбелязаните ресторанти или като списък. Клиентите избират доставка или вземане на място, могат да поръчат от няколко ресторанта наведнъж и следят всяка поръчка на живо, включително куриера. Поръчките с алкохол минават през проверка за възраст.",
      },
      {
        title: "Приложения за кухнята и пътя",
        body: "Новите поръчки звънят като телефонно обаждане, дори при заключен екран, така че нито натоварената кухня, нито куриерът пропуска поръчка. Приложението за ресторанти печата бележки на вградения принтер на POS терминала; приложението за куриери показва маршрута на картата и бутон за начало и край на смяната.",
      },
    ],
    outcome: [
      "На живо на fastcat.bg с местни ресторанти от Габрово, с реални поръчки, платени с карта или в брой. Сайтът и клиентското приложение работят на български и английски.",
    ],
    shotAlt:
      "Сайтът на FastCat: „Gabrovo's favourite places, delivered to your door“ върху тъмнозелен хедър с лаймова вълна, над категориите ястия и ресторантите в Габрово.",
    phoneAlt:
      "FastCat на телефон: „Gabrovo's favourite places, delivered to your door“ с полето за адрес на доставка, категориите ястия и долната лента с раздели на приложението.",
  },
  parkqui: {
    kind: "Платформа-маркетплейс",
    summary: "Пълноценна платформа за паркоместа за общност от 2000 души в България.",
    proves:
      "Акаунти и роли, търсене по карта в реални обяви и админ частта, която поддържа платформата в движение.",
    problem: [
      "Общност от 2000 души търсеше и предлагаше паркоместа чрез публикации във Facebook групи. Публикациите потъват за часове, а нищо не показва какво реално е свободно близо до мястото, където трябва да бъдете.",
    ],
    decisions: [
      {
        title: "Една платформа, две роли",
        body: "Шофьорите и собствениците на паркоместа използват една система за акаунти, всеки със своята част от продукта: собствениците публикуват места и задават кога са свободни, шофьорите ги намират и резервират предварително.",
      },
      {
        title: "Търсене върху истинска карта",
        body: "Обявите са върху карта на Mapbox, така че шофьорът търси по мястото, където трябва да бъде, вместо да превърта поток от публикации.",
      },
      {
        title: "Акаунти и данни в Supabase",
        body: "Вписването, профилите и базата с обяви работят върху един управляван бекенд, което запази проекта компактен, без компромиси с удостоверяването.",
      },
    ],
    outcome: [
      "На живо на park-qui.vercel.app. Публичният сайт е отворен за всички; търсенето, обявите и картата са достъпни след вход.",
    ],
    shotAlt:
      "Сайтът на ParkQui: тъмносиня начална страница на маркетплейс за паркоместа, с търсене и действия за обяви.",
    phoneAlt:
      "ParkQui на телефон: „Вашето паркомясто Ви очаква“, с бутони за търсене и предлагане и панел 2 мин, 100%, 24/7.",
  },
  popwrists: {
    kind: "Страница за пускане",
    summary:
      "Сайт за пускане и списък с чакащи за неофициален адаптер за китка за AP × Swatch Royal Pop.",
    proves: "Разчита изцяло на типографията и цвета, с едно действие: запишете се в списъка.",
    problem: [],
    decisions: [],
    outcome: [],
    shotAlt:
      "Сайтът на PopWrists: едър черен и преливащ шрифт върху топъл светъл фон, над поле за списъка с чакащи.",
    phoneAlt:
      "PopWrists на телефон: „The Royal Pop. Now on your wrist.“ над полето за списъка и точките с цветове.",
  },
};

/** A project in the given language. English is the source; others overlay it. */
export function localizeProject(project: CaseStudy, locale: "en" | "bg"): CaseStudy {
  if (locale !== "bg") return project;
  const t = WORK_BG[project.slug];
  if (!t) return project;
  return {
    ...project,
    kind: t.kind,
    summary: t.summary,
    proves: t.proves,
    problem: t.problem.length ? t.problem : project.problem,
    decisions: t.decisions.length ? t.decisions : project.decisions,
    outcome: t.outcome.length ? t.outcome : project.outcome,
    shot: project.shot && t.shotAlt ? { ...project.shot, alt: t.shotAlt } : project.shot,
    phone: project.phone && t.phoneAlt ? { ...project.phone, alt: t.phoneAlt } : project.phone,
  };
}
