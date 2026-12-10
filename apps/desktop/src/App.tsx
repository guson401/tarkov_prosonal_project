import { Component, useEffect, useMemo, useRef, useState, type ErrorInfo, type FormEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import Database from "@tauri-apps/plugin-sql";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { emit, listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { startItemScannerEngine } from "./item-scanner-engine";
import { experienceRequiredForLevel, getPlayerExperienceProgress, MAX_PLAYER_EXPERIENCE, playerLevelForExperience } from "./player-levels";
import {
  Activity, ArrowDown, ArrowUp, Backpack, Bell, BookOpen, ChevronDown, ClipboardList, Clock3, Crosshair, Eye, EyeOff, Headphones, Home, Info, Minus, Plus, Syringe, Target, X, PanelLeftClose, PanelLeftOpen,
  GripVertical, Map, MapPin, Search, Settings, Shield, ShieldCheck, Sparkles, Store, UserRound, Users, Wallet,
} from "lucide-react";
import {
  getMapMarkerCategories, getMapMarkers, getMapDisplayName, getMapLocationDisplayName, getBossDisplayName, getMapTileLayout, markerCategories, projectMapMarker, unprojectMapPosition, toMapOptions,
  type MapCatalogEntry, type MapMarker, type MarkerCategoryId, type MapOption, type MapPosition, type QuestObjectiveMapMarker, type TarkovMap,
} from "./map-data";
import "./maps.css";
import "./quests.css";
import "./quest-translation.css";
import "./settings.css";
import "./quest-meta.css";
import "./profile.css";
import "./injectors.css";
import "./ballistics.css";
import "./items.css";
import "./quest-mode.css";
import { getSkillDetails, skillIconPath, skillWikiUrl } from "./skill-details";
import { storyChapterNotes, ticketEndings, type TicketEnding } from "./story-details";
import { storyChapterDescriptions, storyChapterGuides, storyChapterMarks, storyChapterSources, type StoryGuideStep } from "./story-guides";
import traderLoyaltyWiki from "../../../resources/quests/trader-loyalty-wiki.json";
import questModeAvailability from "../../../resources/quests/quest-mode-availability.json";
import questAccessRequirements from "../../../resources/quests/quest-access-requirements.json";
import questRequiredItems from "../../../resources/quests/quest-required-items.json";
import ticketStoryBase from "../../../resources/quests/the-ticket-story-base.json";
import { HideoutPage, NeededItemsPage, editionStashLevel, gameEditions, type GameEdition } from "./progression-pages";
import { SeasonPassPage } from "./season-pass-page";
import "./progression.css";
import { CultistCirclePage } from "./cultist-circle";
import { LoadoutPage } from "./loadout-page";
import { WeaponPresetsPage } from "./weapon-presets-page";
import { loadStoryChapterEdits, saveStoryChapterEdits } from "./story-storage";
import { EditDataImportSettings } from "./edit-data-import";
import "./polymarket.css";
import "./shop.css";

type Tab = "프로필" | "퀘스트" | "필요 아이템" | "은신처" | "컬티스트 서클" | "시즌 패스" | "방탄판" | "방탄 장비" | "헤드셋" | "아이템" | "주사기" | "탄도학" | "플리마켓" | "맵" | "보스" | "상점" | "스킬" | "설정" | "장비 가치" | "무기 프리셋";
type QuestCustomTraderRequirement = { trader: string; loyaltyLevel: number; minimumReputation: number | null };
type QuestCustomAccess = { enabled: boolean; trader: string; playerLevel: number; loyaltyLevel: number; minimumReputation: number | null; traderRequirements?: QuestCustomTraderRequirement[]; prerequisiteQuestTitles: string[]; prerequisiteQuestCount: number };
type QuestRecord = { manualQuestCategory?: 1 | 2 | 3 | 4 | "major" | "main"; manualQuestChain?: string; manualQuestChainTrader?: string; manualQuestChainDisabled?: boolean; id: number; title: string; titleKo: string; objectivesKo: string[]; objectiveCounts?: number[]; images?: string[]; customSubmitGroups?: QuestSubmitGroup[]; mutuallyExclusiveQuestIds?: number[]; failureCondition?: string; resetObjectiveProgressOnFail?: boolean; sectionsKo?: { title: string; titleKo: string; text: string; translationSource: string }[]; url: string; content: string; trader: string; wikiTrader?: string; customAccess?: QuestCustomAccess; map: string; linkedMarkers?: { map: string; markerId: string }[]; prerequisites: string; wikiPrerequisites?: string; wikiRequirements?: string; unlocks: string; kappa: boolean };
type QuestPayload = { source: string; sourceUrl: string; terminologySource: string; terminologySourceUrl: string; license: string; licenseUrl: string; attribution: string; fetchedAt: string; contentTranslation?: string; contentTranslationUrl?: string; contentTranslatedAt?: string; quests: QuestRecord[] };
type GameMode = "PVP" | "PVE";
const ITEM_SCANNER_ENABLED_KEY = "fieldnote.itemScannerEnabled";
const questModePages = questModeAvailability as { pveOnly: string[]; pvpOnly: string[] };
type QuestAccessRequirement = { trader: string; type: "level" | "reputation"; compare: ">=" | ">" | "<=" | "<"; value: number };
type QuestAccessTaskRequirement = { page: string; title: string; statuses: string[] };
type QuestAccessTaskCountRequirement = { trader: string; level: number; count: number; tasks: QuestAccessTaskRequirement[] };
type QuestAccessVariant = { playerLevel: number; traderRequirements: QuestAccessRequirement[]; taskRequirements: QuestAccessTaskRequirement[]; taskRequirementGroups?: QuestAccessTaskRequirement[][]; taskCountRequirements?: QuestAccessTaskCountRequirement[]; enforceRequirements?: boolean };
const questAccessData = questAccessRequirements as { modes: Record<"pve" | "pvp", Record<string, QuestAccessVariant[]>> };
type QuestSubmitGroup = { type: string; count: number; optional: boolean; foundInRaid: boolean; label?: string; items: string[] };
const questSubmitData = questRequiredItems as { modes: Record<"pve" | "pvp", { questId?: number; title: string; groups: QuestSubmitGroup[] }[]> };
function questWikiPage(quest: QuestRecord) {
  try { return decodeURIComponent(new URL(quest.url).pathname).split("/").pop()?.toLowerCase() ?? ""; } catch { return ""; }
}
function normalizeQuestRewardStyle(text: string) {
  return text.split(/\r?\n/).map((line) => {
    const normalized = line.replaceAll("경험치", "EXP");
    const level = normalized.match(/정보\s*(?:센터|시설)\s*(?:레벨|등급)\s*(\d+)/i)?.[1];
    const amount = normalized.match(/([\d,]+(?:\.\d+)?)\s*(루블|달러|유로|GP 동전)/i);
    if (!level || !amount) return normalized;
    return `정보 센터 레벨 ${level} ${amount[1]} ${amount[2]}`;
  }).join("\n");
}
function normalizeSavedQuestEdits(value: Record<number, Partial<QuestRecord>>) {
  const replaceTraderName = (entry: unknown): unknown => {
    if (typeof entry === "string") return entry.replaceAll("프라포르", "프라퍼");
    if (Array.isArray(entry)) return entry.map(replaceTraderName);
    if (entry && typeof entry === "object") return Object.fromEntries(Object.entries(entry).map(([key, child]) => [key, replaceTraderName(child)]));
    return entry;
  };
  const normalized = replaceTraderName(value) as Record<number, Partial<QuestRecord>>;
  for (const edit of Object.values(normalized)) {
    if (!Array.isArray(edit.sectionsKo)) continue;
    edit.sectionsKo = edit.sectionsKo.map((section) => /^(rewards|보상)$/i.test(section.title) ? { ...section, text: normalizeQuestRewardStyle(section.text) } : section);
  }
  return normalized;
}
function isQuestAvailableInMode(quest: QuestRecord, mode: GameMode) {
  const page = questWikiPage(quest);
  if (!page) return true;
  return mode === "PVE" ? !questModePages.pvpOnly.includes(page) : !questModePages.pveOnly.includes(page);
}
function questRequirementMet(actual: number, requirement: QuestAccessRequirement) {
  if (requirement.compare === ">=") return actual >= requirement.value;
  if (requirement.compare === ">") return actual > requirement.value;
  if (requirement.compare === "<=") return actual <= requirement.value;
  return actual < requirement.value;
}
function questPageKey(page: string) { return page.toLowerCase().replace(/[^a-z0-9]/g, ""); }
type PlayerProfile = { name: string; faction: "USEC" | "BEAR"; level: number; experience: number; prestige: number; traderRep: Record<string, number>; traderSales: Record<string, number>; skills: Record<string, number>; weaponMastery: Record<string, number>; prestigeMode: "PVP" | "PVE"; edition: GameEdition; stashRoubles: number; hideout: Record<string, number>; hideoutMaterials: Record<string, number>; hideoutMaterialsInRaid: Record<string, number>; prestigeChecks: Record<string, boolean> };
const skillCatalog: { id: string; name: string; category: string }[] = [
  ...["Endurance", "Health", "Immunity", "Metabolism", "Strength", "Stress Resistance", "Vitality"].map((name) => ({ id: name.toLowerCase().replaceAll(" ", "_"), name, category: "Physical" })),
  ...["Aim Drills", "Assault Rifles", "Bolt-action Rifles", "DMRs", "Heavy Machine Guns", "Light Machine Guns", "Melee", "Pistols", "Revolvers", "Grenade Launchers", "Shotguns", "Submachine Guns", "Throwables", "Troubleshooting", "Underbarrel Launchers"].map((name) => ({ id: name.toLowerCase().replaceAll(" ", "_"), name, category: "Combat" })),
  ...["Covert Movement", "Crafting", "Heavy Vests", "Hideout Management", "Light Vests", "Mag Drills", "Search", "Surgery", "Weapon Maintenance"].map((name) => ({ id: name.toLowerCase().replaceAll(" ", "_"), name, category: "Practical" })),
  ...["Attention", "Charisma", "Intellect", "Perception"].map((name) => ({ id: name.toLowerCase(), name, category: "Mental" })),
  ...["Auctions", "Clean Operations", "Field Medicine", "First Aid", "Lockpicking", "Night Ops", "Shadow Connections", "Silent Ops", "Task Performance"].map((name) => ({ id: name.toLowerCase().replaceAll(" ", "_"), name, category: "Other" })),
  ...["BEAR AK Systems", "BEAR Assault Operations", "BEAR Authority", "BEAR Heavy Caliber", "BEAR Raw Power"].map((name) => ({ id: name.toLowerCase().replaceAll(" ", "_"), name, category: "Other" })),
];
const PROFILE_KEY = "fieldnote.profile";
const DEFAULT_PROFILE: PlayerProfile = { name: "SCAV-0412", faction: "USEC", level: 24, experience: experienceRequiredForLevel(24), prestige: 0, traderRep: {}, traderSales: {}, skills: Object.fromEntries(skillCatalog.map((skill) => [skill.id, 0])), weaponMastery: {}, prestigeMode: "PVE", edition: "standard", stashRoubles: 0, hideout: { stash: 1 }, hideoutMaterials: {}, hideoutMaterialsInRaid: {}, prestigeChecks: {} };
function withMaterialInRaidCount(profile: PlayerProfile, item: string, count: number): PlayerProfile {
  const nextInRaid = Math.max(0, Math.floor(count));
  const previousInRaid = Math.max(0, profile.hideoutMaterialsInRaid[item] ?? 0);
  const previousTotal = Math.max(previousInRaid, profile.hideoutMaterials[item] ?? 0);
  const nextTotal = Math.max(nextInRaid, previousTotal + nextInRaid - previousInRaid);
  return {
    ...profile,
    hideoutMaterials: { ...profile.hideoutMaterials, [item]: nextTotal },
    hideoutMaterialsInRaid: { ...profile.hideoutMaterialsInRaid, [item]: nextInRaid },
  };
}

const navItems: { label: Tab; icon: typeof Home }[] = [
  { label: "프로필", icon: UserRound },
  { label: "퀘스트", icon: Crosshair },
  { label: "필요 아이템", icon: BookOpen },
  { label: "은신처", icon: Home },
  { label: "컬티스트 서클", icon: Sparkles },
  { label: "시즌 패스", icon: ClipboardList },
  { label: "방탄판", icon: Shield },
  { label: "방탄 장비", icon: ShieldCheck },
  { label: "헤드셋", icon: Headphones },
  { label: "주사기", icon: Syringe },
  { label: "탄도학", icon: Target },
  { label: "플리마켓", icon: Activity },
  { label: "맵", icon: Map },
  { label: "보스", icon: Crosshair },
  { label: "상점", icon: Store },
  { label: "스킬", icon: Activity },
  { label: "아이템", icon: Backpack },
  { label: "장비 가치", icon: Wallet },
  { label: "무기 프리셋", icon: Crosshair },
];
const NAV_ORDER_KEY = "fieldnote.navOrder";
const NAV_HIDDEN_KEY = "fieldnote.hiddenTabs";
function normalizeNavOrder(value: unknown): Tab[] {
  const labels = navItems.map((item) => item.label);
  const saved = Array.isArray(value) ? value.filter((label): label is Tab => typeof label === "string" && labels.includes(label as Tab)) : [];
  return [...new Set(saved), ...labels.filter((label) => !saved.includes(label))];
}
function normalizeHiddenTabs(value: unknown): Tab[] {
  const labels = navItems.map((item) => item.label);
  return Array.isArray(value) ? [...new Set(value.filter((label): label is Tab => typeof label === "string" && labels.includes(label as Tab)))] : [];
}
type QuestVisibility = "all" | "available";
const QUEST_VISIBILITY_KEY = "fieldnote.questVisibility";
const MAP_DEFAULT_MARKER_CATEGORIES_KEY = "fieldnote.mapDefaultMarkerCategories";
const SHOW_COMPLETED_QUESTS_KEY = "fieldnote.showCompletedQuests";
const SHOW_PAST_EVENT_QUESTS_KEY = "fieldnote.showPastEventQuests";
const ACTIVE_QUESTS_KEY = "fieldnote.activeQuests";
const QUEST_GROUP_COLLAPSE_KEY = "fieldnote.questGroupCollapse";
const COMPLETED_QUEST_AT_KEY = "fieldnote.completedQuestAt";
const STORY_PROGRESS_KEY = "fieldnote.storyChapterProgress";
const STORY_ENDING_KEY = "fieldnote.storyEndingGoal";
const SCREENSHOT_SHORTCUT_KEY = "fieldnote.screenshotShortcut";
const SCREENSHOT_DELAY_KEY = "fieldnote.screenshotDelayMs";
const SCREENSHOT_FOLDER_KEY = "fieldnote.screenshot-folder";
const USER_QUEST_PINS_KEY = "fieldnote.userQuestPins";
type ParsedTarkovScreenshot = { name: string; x: number; y: number; z: number; yaw: number };
function parseTarkovScreenshot(name: string): ParsedTarkovScreenshot | null {
  const match = name.match(/(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)_(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const [, x, y, z, qx, qy, qz, qw] = match;
  const nx = Number(qx), ny = Number(qy), nz = Number(qz), nw = Number(qw);
  const yaw = Math.atan2(2 * (nw * ny + nx * nz), 1 - 2 * (ny * ny + nz * nz)) * 180 / Math.PI;
  return { name, x: Number(x), y: Number(y), z: Number(z), yaw };
}
function shortcutFromKeyboardEvent(event: { code: string; ctrlKey: boolean; altKey: boolean; shiftKey: boolean; metaKey: boolean }) {
  const key = event.code;
  const supportedKeys = /^(PrintScreen|F(?:[1-9]|1\d|2[0-4])|Key[A-Z]|Digit\d|Space|Insert|Delete|Home|End|PageUp|PageDown|Arrow(?:Up|Down|Left|Right)|Backquote|Backslash|BracketLeft|BracketRight|Comma|Equal|Minus|Period|Quote|Semicolon|Slash|Backspace|CapsLock|Enter|Tab|ScrollLock|NumLock|Numpad(?:\d|Add|Decimal|Divide|Enter|Equal|Multiply|Subtract))$/;
  if (!supportedKeys.test(key)) return "";
  const modifiers = [event.ctrlKey ? "Ctrl" : "", event.altKey ? "Alt" : "", event.shiftKey ? "Shift" : "", event.metaKey ? "Super" : ""].filter(Boolean);
  return [...modifiers, key].join("+");
}
type StoryProgress = Record<string, "not-started" | "active" | "completed">;

function App() {
  const [activeTab, setActiveTab] = useState<Tab>(() => { try { const hidden = normalizeHiddenTabs(JSON.parse(localStorage.getItem(NAV_HIDDEN_KEY) ?? "[]")); return normalizeNavOrder(JSON.parse(localStorage.getItem(NAV_ORDER_KEY) ?? "[]")).find((label) => !hidden.includes(label)) ?? navItems[0].label; } catch { return navItems[0].label; } });
  const [runtimeError, setRuntimeError] = useState<{ page: string; message: string; stack: string } | null>(null);
  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      if (event.target && event.target !== window) return;
      setRuntimeError({ page: activeTab, message: event.message || "알 수 없는 실행 오류", stack: event.error instanceof Error ? event.error.stack ?? "" : "" });
    };
    const handleRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      setRuntimeError({ page: activeTab, message: reason instanceof Error ? reason.message : String(reason), stack: reason instanceof Error ? reason.stack ?? "" : "" });
    };
    window.addEventListener("error", handleError);
    window.addEventListener("unhandledrejection", handleRejection);
    return () => { window.removeEventListener("error", handleError); window.removeEventListener("unhandledrejection", handleRejection); };
  }, [activeTab]);
  useEffect(() => {
    const openQuest = (event: Event) => {
      const questId = Number((event as CustomEvent<number>).detail);
      if (!Number.isFinite(questId)) return;
      sessionStorage.setItem("fieldnote.openQuestFromMap", String(questId));
      setActiveTab("퀘스트");
    };
    window.addEventListener("fieldnote-open-quest", openQuest);
    return () => window.removeEventListener("fieldnote-open-quest", openQuest);
  }, []);
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [navOrder, setNavOrder] = useState<Tab[]>(() => { try { return normalizeNavOrder(JSON.parse(localStorage.getItem(NAV_ORDER_KEY) ?? "[]")); } catch { return normalizeNavOrder([]); } });
  const [hiddenTabs, setHiddenTabs] = useState<Tab[]>(() => { try { return normalizeHiddenTabs(JSON.parse(localStorage.getItem(NAV_HIDDEN_KEY) ?? "[]")); } catch { return []; } });
  useEffect(() => {
    const handleNavOrder = (event: Event) => {
      const detail = (event as CustomEvent<{ order?: unknown; hidden?: unknown }>).detail;
      const nextOrder = normalizeNavOrder(detail?.order ?? detail);
      const nextHidden = normalizeHiddenTabs(detail?.hidden ?? []);
      setNavOrder(nextOrder);
      setHiddenTabs(nextHidden);
      setActiveTab((current) => nextHidden.includes(current) ? nextOrder.find((label) => !nextHidden.includes(label)) ?? navItems[0].label : current);
    };
    window.addEventListener("fieldnote-nav-order", handleNavOrder);
    return () => window.removeEventListener("fieldnote-nav-order", handleNavOrder);
  }, []);
  const [profile, setProfile] = useState<PlayerProfile>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}") as Partial<PlayerProfile>;
      const legacyLevel = Math.min(79, Math.max(1, Math.floor(saved.level ?? DEFAULT_PROFILE.level)));
      const experience = Math.min(MAX_PLAYER_EXPERIENCE, Math.max(0, Number.isFinite(saved.experience) ? saved.experience! : experienceRequiredForLevel(legacyLevel)));
      const edition = gameEditions.some((entry) => entry.id === saved.edition) ? saved.edition! : DEFAULT_PROFILE.edition;
      const hideout = { ...DEFAULT_PROFILE.hideout, ...saved.hideout };
      hideout.stash = Math.max(hideout.stash ?? 0, editionStashLevel(edition));
      const faction = saved.faction === "BEAR" ? "BEAR" : "USEC";
      return { ...DEFAULT_PROFILE, ...saved, faction, edition, level: playerLevelForExperience(experience), experience, skills: { ...DEFAULT_PROFILE.skills, ...saved.skills }, weaponMastery: saved.weaponMastery ?? {}, traderRep: saved.traderRep ?? {}, traderSales: saved.traderSales ?? {}, hideout, hideoutMaterials: saved.hideoutMaterials ?? {}, hideoutMaterialsInRaid: saved.hideoutMaterialsInRaid ?? {}, prestigeChecks: saved.prestigeChecks ?? {} };
    }
    catch { return DEFAULT_PROFILE; }
  });
  const [completedQuests, setCompletedQuests] = useState<Set<number>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem("fieldnote.completedQuests") ?? "[]") as number[]); }
    catch { return new Set(); }
  });
  const [completedQuestAt, setCompletedQuestAt] = useState<Record<number, number>>(() => { try { return JSON.parse(localStorage.getItem(COMPLETED_QUEST_AT_KEY) ?? "{}"); } catch { return {}; } });
  const [activeQuests, setActiveQuests] = useState<Set<number>>(() => { try { return new Set(JSON.parse(localStorage.getItem(ACTIVE_QUESTS_KEY) ?? "[]") as number[]); } catch { return new Set(); } });
  const [failedQuests, setFailedQuests] = useState<Set<number>>(() => { try { return new Set(JSON.parse(localStorage.getItem("fieldnote.failedQuests") ?? "[]") as number[]); } catch { return new Set(); } });
  const [autoFailedSourcesByTarget, setAutoFailedSourcesByTarget] = useState<Record<number, number[]>>(() => { try { return JSON.parse(localStorage.getItem("fieldnote.autoFailedQuestSources") ?? "{}"); } catch { return {}; } });
  const updateQuestFailed = (questId: number) => { const next = new Set(failedQuests); if (next.has(questId)) next.delete(questId); else next.add(questId); const sources = { ...autoFailedSourcesByTarget }; delete sources[questId]; setAutoFailedSourcesByTarget(sources); localStorage.setItem("fieldnote.autoFailedQuestSources", JSON.stringify(sources)); setFailedQuests(next); localStorage.setItem("fieldnote.failedQuests", JSON.stringify([...next])); };
  const updateQuestActive = (questId: number, active: boolean) => setActiveQuests((current) => { const next = new Set(current); if (active) next.add(questId); else next.delete(questId); localStorage.setItem(ACTIVE_QUESTS_KEY, JSON.stringify([...next])); return next; });
  const [sqliteReady, setSqliteReady] = useState(false);
  const [questVisibility, setQuestVisibility] = useState<QuestVisibility>(() => localStorage.getItem(QUEST_VISIBILITY_KEY) === "available" ? "available" : "all");
  const [defaultMapMarkerCategories, setDefaultMapMarkerCategories] = useState<Record<string, MarkerCategoryId[]>>(() => { try { const saved = JSON.parse(localStorage.getItem(MAP_DEFAULT_MARKER_CATEGORIES_KEY) ?? "null"); const valid = (value: unknown): MarkerCategoryId[] => Array.isArray(value) ? [...new Set(value.filter((id): id is MarkerCategoryId => markerCategories.some((category) => category.id === id)))] : []; if (Array.isArray(saved)) return { "*": valid(saved) }; return saved && typeof saved === "object" ? Object.fromEntries(Object.entries(saved).map(([mapId, ids]) => [mapId, valid(ids)])) : { "*": markerCategories.map((category) => category.id) }; } catch { return { "*": markerCategories.map((category) => category.id) }; } });
  const updateDefaultMapMarkerCategories = (mapId: string, value: MarkerCategoryId[]) => { const next = { ...defaultMapMarkerCategories, [mapId]: [...new Set(value)] }; setDefaultMapMarkerCategories(next); localStorage.setItem(MAP_DEFAULT_MARKER_CATEGORIES_KEY, JSON.stringify(next)); };
  const updateQuestVisibility = (value: QuestVisibility) => { setQuestVisibility(value); localStorage.setItem(QUEST_VISIBILITY_KEY, value); };
  const [showCompletedQuests, setShowCompletedQuests] = useState(() => localStorage.getItem(SHOW_COMPLETED_QUESTS_KEY) !== "false");
  const updateShowCompletedQuests = (value: boolean) => { setShowCompletedQuests(value); localStorage.setItem(SHOW_COMPLETED_QUESTS_KEY, String(value)); };
  const [showPastEventQuests, setShowPastEventQuests] = useState(() => localStorage.getItem(SHOW_PAST_EVENT_QUESTS_KEY) !== "false");
  const updateShowPastEventQuests = (value: boolean) => { setShowPastEventQuests(value); localStorage.setItem(SHOW_PAST_EVENT_QUESTS_KEY, String(value)); };
  const [screenshotShortcut, setScreenshotShortcut] = useState(() => localStorage.getItem(SCREENSHOT_SHORTCUT_KEY) ?? "PrintScreen");
  const [screenshotDelayMs, setScreenshotDelayMs] = useState(() => Math.min(2000, Math.max(100, Number(localStorage.getItem(SCREENSHOT_DELAY_KEY) ?? 500))));
  const [screenshotFolder, setScreenshotFolder] = useState(() => localStorage.getItem(SCREENSHOT_FOLDER_KEY) ?? "");
  const [screenshotShortcutStatus, setScreenshotShortcutStatus] = useState("");
  const [itemScannerEnabled, setItemScannerEnabled] = useState(() => localStorage.getItem(ITEM_SCANNER_ENABLED_KEY) === "true");
  const [itemScannerStatus, setItemScannerStatus] = useState("");
  const [itemScannerRestarting, setItemScannerRestarting] = useState(false);
  const [localizedItemNames, setLocalizedItemNames] = useState<Record<string, string>>({});
  const updateItemScannerEnabled = (enabled: boolean) => { setItemScannerEnabled(enabled); localStorage.setItem(ITEM_SCANNER_ENABLED_KEY, String(enabled)); };
  const restartItemScanner = async () => {
    if (!isTauri() || !itemScannerEnabled || itemScannerRestarting) return;
    setItemScannerRestarting(true);
    const invokeWithTimeout = async (command: string) => {
      let timeout = 0;
      try {
        return await Promise.race([
          invoke(command),
          new Promise<never>((_, reject) => { timeout = window.setTimeout(() => reject(new Error(`${command} timed out after 8 seconds`)), 8000); }),
        ]);
      } finally {
        window.clearTimeout(timeout);
      }
    };
    try {
      setItemScannerStatus("기존 스캐너 창을 닫는 중...");
      await invokeWithTimeout("close_item_scanner_window");
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      setItemScannerStatus("새 스캐너 창을 여는 중...");
      await invokeWithTimeout("open_item_scanner_window");
      setItemScannerStatus("새 스캐너 창을 열었습니다.");
    } catch (error) {
      setItemScannerStatus(`Scanner restart failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setItemScannerRestarting(false);
    }
  };
  const updateScreenshotShortcut = (value: string) => { setScreenshotShortcut(value); localStorage.setItem(SCREENSHOT_SHORTCUT_KEY, value); };
  const updateScreenshotDelayMs = (value: number) => { const next = Math.min(2000, Math.max(100, Math.round(value / 100) * 100)); setScreenshotDelayMs(next); localStorage.setItem(SCREENSHOT_DELAY_KEY, String(next)); };
  const updateScreenshotFolder = (value: string) => { setScreenshotFolder(value); localStorage.setItem(SCREENSHOT_FOLDER_KEY, value); };

  useEffect(() => {
    if (!isTauri() || !itemScannerEnabled) { setLocalizedItemNames({}); return; }
    let cancelled = false;
    setItemScannerStatus("한국어 아이템 이름을 불러오는 중…");
    const mode = profile.prestigeMode === "PVE" ? "pve" : "regular";
    void fetch(`https://json.tarkov.dev/${mode}/items_ko`).then((response) => {
      if (!response.ok) throw new Error(`번역 데이터 응답 오류 (${response.status})`);
      return response.json() as Promise<Record<string, unknown>>;
    }).then((payload) => {
      const dictionary = (payload.translations && typeof payload.translations === "object" ? payload.translations : payload.data && typeof payload.data === "object" ? payload.data : payload) as Record<string, unknown>;
      const names: Record<string, string> = {};
      for (const [key, value] of Object.entries(dictionary)) if (typeof value === "string") names[key] = value;
      const localizedItems = dictionary.items && typeof dictionary.items === "object" ? dictionary.items as Record<string, unknown> : {};
      for (const [id, value] of Object.entries(localizedItems)) if (value && typeof value === "object" && "name" in value && typeof value.name === "string") names[`${id} Name`] = value.name;
      if (!Object.keys(names).length) throw new Error("한국어 아이템 이름이 번역 데이터에 없습니다.");
      if (!cancelled) { setLocalizedItemNames(names); setItemScannerStatus("한국어 아이템 이름을 불러왔습니다."); }
    }).catch((error) => {
      if (!cancelled) { setLocalizedItemNames({}); setItemScannerStatus(`한국어 이름 데이터 조회 실패 · ${error instanceof Error ? error.message : String(error)}`); }
    });
    return () => { cancelled = true; };
  }, [itemScannerEnabled, profile.prestigeMode]);
  const [storyProgress, setStoryProgress] = useState<StoryProgress>(() => { try { return JSON.parse(localStorage.getItem(STORY_PROGRESS_KEY) ?? "{}"); } catch { return {}; } });
  const updateStoryProgress = (chapter: string, value: StoryProgress[string]) => { const next = { ...storyProgress, [chapter]: value }; setStoryProgress(next); localStorage.setItem(STORY_PROGRESS_KEY, JSON.stringify(next)); };
  const [fontScale, setFontScale] = useState(() => Math.min(200, Math.max(70, Number(localStorage.getItem("fieldnote.fontScale") ?? 100))));
  const updateFontScale = (value: number) => { const next = Math.min(200, Math.max(70, value)); setFontScale(next); localStorage.setItem("fieldnote.fontScale", String(next)); };
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem("fieldnote.sidebarCollapsed") === "true");
  const toggleSidebar = () => setSidebarCollapsed((collapsed) => { const next = !collapsed; localStorage.setItem("fieldnote.sidebarCollapsed", String(next)); return next; });
  const [fleaMarketState, setFleaMarketState] = useState<FleaMarketState>({ items: [], loading: true, error: "", updatedAt: null, lastManualRefreshAt: 0 });
  const fleaMarketLoader = useRef<((manual: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    let timer: number | undefined;
    let unlisten: (() => void) | undefined;
    void listen("screenshot-shortcut-pressed", () => {
      if (localStorage.getItem("fieldnote.capturingScreenshotShortcut") === "true") return;
      const pressedAt = Date.now();
      setScreenshotShortcutStatus(`${screenshotShortcut} 감지 · 파일 확인 대기 중`);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void (async () => {
          try {
            const folder = localStorage.getItem(SCREENSHOT_FOLDER_KEY) || await invoke<string>("default_screenshot_directory");
            if (!folder) throw new Error("스크린샷 폴더 경로를 설정해 주세요.");
            localStorage.setItem(SCREENSHOT_FOLDER_KEY, folder);
            const entries = await invoke<{ name: string; modifiedMillis: number }[]>("scan_tarkov_screenshots", { folder, sinceMillis: pressedAt - 500 });
            if (cancelled) return;
            const parsed = entries.map((entry) => parseTarkovScreenshot(entry.name)).filter((entry): entry is ParsedTarkovScreenshot => !!entry).at(-1);
            if (!parsed) {
              const invalidName = entries.at(-1)?.name;
              setScreenshotShortcutStatus(invalidName ? `감지된 파일명에서 좌표를 읽지 못했습니다: ${invalidName}` : "스크린샷 파일을 찾지 못했습니다. 키와 폴더 경로를 확인해 주세요.");
              return;
            }
            localStorage.setItem("fieldnote.latest-player-screenshot", JSON.stringify(parsed));
            window.dispatchEvent(new CustomEvent("fieldnote-screenshot-location", { detail: parsed }));
            setScreenshotShortcutStatus(`${screenshotShortcut} 감지 완료 · ${parsed.name}`);
          } catch (error) {
            if (!cancelled) setScreenshotShortcutStatus(error instanceof Error ? error.message : String(error));
          }
        })();
      }, screenshotDelayMs);
    }).then((stopListening) => {
      if (cancelled) { stopListening(); return; }
      unlisten = stopListening;
      return invoke("configure_screenshot_shortcut", { shortcut: screenshotShortcut });
    }).then(() => {
      if (!cancelled) setScreenshotShortcutStatus(screenshotShortcut ? `${screenshotShortcut} 감지 사용 중 · 게임 입력 전달` : "스크린샷 키 미설정");
    }).catch((error) => {
      if (!cancelled) setScreenshotShortcutStatus(`단축키 감지 설정 실패: ${error instanceof Error ? error.message : String(error)}`);
    });
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      unlisten?.();
    };
  }, [screenshotShortcut, screenshotDelayMs, fleaMarketState.items]);

  useEffect(() => {
    if (!isTauri()) return;
    if (!itemScannerEnabled) {
      void invoke("close_item_scanner_window").catch(() => {});
      setItemScannerStatus("꺼짐");
      return;
    }
    let cancelled = false;
    let stopEngine: (() => Promise<void>) | undefined;
    let stopReady: (() => void) | undefined;
    let readyTimer = 0;
    void (async () => {
      try {
        let resolveReady!: () => void;
        const scannerReady = new Promise<void>((resolve) => { resolveReady = resolve; });
        stopReady = await listen("item-scanner-ready", () => resolveReady());
        await invoke("open_item_scanner_window");
        await Promise.race([scannerReady, new Promise<void>((resolve) => { readyTimer = window.setTimeout(resolve, 5000); })]);
        stopReady();
        stopReady = undefined;
        window.clearTimeout(readyTimer);
        if (cancelled) return;
        await emit("item-scanner-init");
        if (!fleaMarketState.items.length) {
          const status = "시세 아이템을 불러오는 중입니다.";
          setItemScannerStatus(status);
          await emit("item-scanner-status", status);
          return;
        }
        stopEngine = await startItemScannerEngine({
          items: fleaMarketState.items,
          localizedNames: localizedItemNames,
          onStatus: (status) => {
            setItemScannerStatus(status);
            void emit("item-scanner-status", status);
          },
        });
        if (cancelled) await stopEngine();
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const status = `스캐너 시작 실패: ${message}`;
        setItemScannerStatus(status);
        await emit("item-scanner-status", status);
      }
    })();
    return () => {
      cancelled = true;
      stopReady?.();
      window.clearTimeout(readyTimer);
      if (stopEngine) void stopEngine();
    };
  }, [itemScannerEnabled, fleaMarketState.items, localizedItemNames]);

  useEffect(() => {
    if (!isTauri()) return;
    let unlisten: (() => void) | undefined;
    void listen("item-scanner-disable", () => updateItemScannerEnabled(false)).then((stop) => { unlisten = stop; });
    return () => unlisten?.();
  }, []);

  useEffect(() => {
    if (isTauri() && !localStorage.getItem(SCREENSHOT_FOLDER_KEY)) {
      void invoke<string>("default_screenshot_directory").then((folder) => { if (folder) updateScreenshotFolder(folder); }).catch(() => {});
    }
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty("--font-scale", String(fontScale / 100));
  }, [fontScale]);
  useEffect(() => {
    let cancelled = false;
    let inFlight = false;
    const load = async (manual = false) => {
      if (inFlight) return;
      inFlight = true;
      setFleaMarketState((current) => ({ ...current, loading: true, error: "" }));
      try {
        const gameMode = profile.prestigeMode === "PVE" ? "pve" : "regular";
        const itemsUrl = `https://json.tarkov.dev/${gameMode}/items`;
        const response = await fetch(itemsUrl);
        if (!response.ok) throw new Error(`Tarkov.dev 응답 오류 (${response.status})`);
        const [payload, translationPayload] = await Promise.all([
          response.json() as Promise<unknown>,
          fetch(`${itemsUrl}_en`).then(async (translationResponse) => translationResponse.ok ? await translationResponse.json() as unknown : {}).catch(() => ({})),
        ]);
        const rows = fleaItemsFromPayload(payload, fleaNamesFromPayload(translationPayload));
        if (!rows.length) throw new Error("Tarkov.dev 아이템 응답에서 아이템 기록을 찾지 못했습니다.");
        if (!cancelled) setFleaMarketState((current) => ({ ...current, items: rows.filter((item) => (item.lastLowPrice ?? 0) > 0 || (item.traderHighPrice ?? 0) > 0 || (item.avg24hPrice ?? 0) > 0), loading: false, error: "", updatedAt: new Date(), lastManualRefreshAt: manual ? Date.now() : current.lastManualRefreshAt }));
      } catch (reason) {
        if (!cancelled) setFleaMarketState((current) => ({ ...current, loading: false, error: reason instanceof Error ? reason.message : "플리마켓 가격을 불러오지 못했습니다.", lastManualRefreshAt: manual ? Date.now() : current.lastManualRefreshAt }));
      } finally {
        inFlight = false;
      }
    };
    fleaMarketLoader.current = load;
    void load();
    const interval = window.setInterval(() => { void load(); }, 60 * 60 * 1000);
    return () => { cancelled = true; window.clearInterval(interval); fleaMarketLoader.current = null; };
  }, [profile.prestigeMode]);
  const playerName = profile.name;
  const updateProfile = (next: PlayerProfile) => { setProfile(next); localStorage.setItem(PROFILE_KEY, JSON.stringify(next)); };
  const resetProfileProgress = () => {
    updateProfile({ ...DEFAULT_PROFILE, level: 1, experience: 0, prestige: profile.prestige, faction: profile.faction, prestigeMode: profile.prestigeMode, edition: profile.edition, hideout: { stash: editionStashLevel(profile.edition) } });
    setCompletedQuests(new Set());
    setCompletedQuestAt({});
    setActiveQuests(new Set());
    setFailedQuests(new Set());
    setAutoFailedSourcesByTarget({});
    localStorage.setItem(ACTIVE_QUESTS_KEY, "[]");
    localStorage.setItem("fieldnote.failedQuests", "[]");
    localStorage.setItem("fieldnote.autoFailedQuestSources", "{}");
    localStorage.setItem("fieldnote.completedQuests", "[]");
    localStorage.setItem(COMPLETED_QUEST_AT_KEY, "{}");
    localStorage.removeItem("fieldnote.questObjectiveProgress");
    localStorage.removeItem("fieldnote.storyObjectiveProgress");
    localStorage.removeItem("fieldnote.storyObjectiveCounts");
    setStoryProgress({});
    localStorage.setItem(STORY_PROGRESS_KEY, "{}");
  };

  useEffect(() => {
    if (!isTauri()) { setSqliteReady(true); return; }
    let cancelled = false;
    void (async () => {
      const db = await Database.load("sqlite:tarkov_companion.db");
      if (cancelled) return;
      await db.execute("INSERT OR IGNORE INTO profiles (profile_id, profile_name, player_level, prestige_level, experience_points, created_at, updated_at) VALUES (1, ?, ?, ?, ?, datetime('now'), datetime('now'))", [profile.name, profile.level, profile.prestige, profile.experience]);
      for (const skill of skillCatalog) await db.execute("INSERT OR IGNORE INTO skills (skill_id, name_en, category, skill_type) VALUES (?, ?, ?, 'character')", [skill.id, skill.name, skill.category]);
      const skillRows = await db.select<{ skill_id: string; level: number }[]>("SELECT skill_id, level FROM profile_skills WHERE profile_id = 1");
      const masteryRows = await db.select<{ weapon_key: string; level: number }[]>("SELECT weapon_key, level FROM profile_weapon_mastery WHERE profile_id = 1");
      if (cancelled) return;
      if (skillRows.length || masteryRows.length) {
        setProfile((current) => ({ ...current, skills: { ...current.skills, ...Object.fromEntries(skillRows.map((row) => [row.skill_id, row.level])) }, weaponMastery: Object.fromEntries(masteryRows.map((row) => [row.weapon_key, row.level])) }));
      }
      setSqliteReady(true);
    })().catch((error) => console.error("Failed to load profile skills from SQLite", error));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!isTauri() || !sqliteReady) return;
    let cancelled = false;
    void (async () => {
      const db = await Database.load("sqlite:tarkov_companion.db");
      if (cancelled) return;
      await db.execute("UPDATE profiles SET profile_name = ?, player_level = ?, prestige_level = ?, experience_points = ?, updated_at = datetime('now') WHERE profile_id = 1", [profile.name, profile.level, profile.prestige, profile.experience]);
      for (const skill of skillCatalog) await db.execute("INSERT INTO profile_skills (profile_id, skill_id, level, updated_at) VALUES (1, ?, ?, datetime('now')) ON CONFLICT(profile_id, skill_id) DO UPDATE SET level = excluded.level, updated_at = excluded.updated_at", [skill.id, profile.skills[skill.id] ?? 0]);
      await db.execute("DELETE FROM profile_weapon_mastery WHERE profile_id = 1");
      for (const [weapon, level] of Object.entries(profile.weaponMastery)) await db.execute("INSERT INTO profile_weapon_mastery (profile_id, weapon_key, level, updated_at) VALUES (1, ?, ?, datetime('now'))", [weapon, level]);
    })().catch((error) => console.error("Failed to save profile skills to SQLite", error));
    return () => { cancelled = true; };
  }, [sqliteReady, profile.name, profile.level, profile.experience, profile.prestige, profile.skills, profile.weaponMastery]);

  return (
    <div className={`app-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><Shield size={20} /></div><div><strong>FIELD<span>NOTE</span></strong><small>TARKOV COMPANION</small></div></div>
        <button type="button" className="sidebar-toggle" onClick={toggleSidebar} aria-label={sidebarCollapsed ? "사이드바 펼치기" : "사이드바 접기"} title={sidebarCollapsed ? "사이드바 펼치기" : "사이드바 접기"}>{sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button>
        <div className="sidebar-label">메인 메뉴</div>
        <nav aria-label="메인 메뉴">
          {navOrder.filter((label) => !hiddenTabs.includes(label)).map((label) => navItems.find((item) => item.label === label)!).map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${activeTab === label ? "active" : ""}`} onClick={() => setActiveTab(label)}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom"><button className={`nav-item ${activeTab === "설정" ? "active" : "muted"}`} onClick={() => setActiveTab("설정")}><Settings size={18} /><span>설정</span></button></div>
        <div className="sidebar-version">FIELDNOTE v0.11.0 <span>•</span> 로컬 모드</div>
      </aside>

      <main className="main-area">
        <header className="topbar"><div className="breadcrumb"><div className="brand-menu-wrap"><button className="brand-menu-trigger" aria-label="FIELDNOTE 메뉴" aria-haspopup="menu" aria-expanded={brandMenuOpen} onClick={() => setBrandMenuOpen((open) => !open)}>FIELDNOTE <ChevronDown size={13} /></button>{brandMenuOpen && <div className="brand-menu" role="menu"><button role="menuitem" onClick={() => { setActiveTab("프로필"); setBrandMenuOpen(false); }}><UserRound size={14} />프로필 바로가기</button><div className="brand-menu-version"><small>기준 게임 데이터</small><strong>Tarkov.dev 최신 API</strong><span>고정 EFT 패치 버전 없음</span></div></div>}</div><span>/</span> {activeTab.toUpperCase()}</div><div className="top-actions"><label className="font-scale-control" title="화면 크기 조절"><span>A</span><input type="range" min={70} max={200} step={5} value={fontScale} aria-label="글자 크기 조절" onChange={(event) => updateFontScale(Number(event.target.value))} /><strong>A</strong><output>{fontScale}%</output></label><button className="icon-button" aria-label="검색"><Search size={18} /></button><button className="icon-button notification" aria-label="알림"><Bell size={18} /><i /></button><div className="top-divider" /><button className="profile-chip" onClick={() => setActiveTab("프로필")}><div className="avatar small-avatar">{playerName.slice(0, 1)}</div><span>{playerName}</span><ChevronDown size={14} /></button></div></header>

        <PageErrorBoundary key={activeTab} pageName={activeTab}>{activeTab === "프로필" ? <ProfilePage profile={profile} updateProfile={updateProfile} completedQuests={completedQuests} setCompletedQuests={setCompletedQuests} setCompletedAt={setCompletedQuestAt} resetProfile={resetProfileProgress} /> : activeTab === "맵" ? <MapsPage completedQuests={completedQuests} activeQuests={activeQuests} screenshotShortcutStatus={screenshotShortcutStatus} defaultVisibleCategories={defaultMapMarkerCategories} /> : activeTab === "보스" ? <BossPage /> : activeTab === "상점" ? <ShopPage mode={profile.prestigeMode} /> : activeTab === "스킬" ? <SkillsPage profile={profile} updateProfile={updateProfile} /> : activeTab === "헤드셋" ? <ItemsPage filterType="headphones" marketItems={fleaMarketState.items} /> : activeTab === "주사기" ? <InjectorsPage /> : activeTab === "탄도학" ? <BallisticsPage /> : activeTab === "플리마켓" ? <FleaMarketPage mode={profile.prestigeMode} data={fleaMarketState} onRefresh={() => { void fleaMarketLoader.current?.(true); }} /> : activeTab === "장비 가치" ? <LoadoutPage marketItems={fleaMarketState.items} updatedAt={fleaMarketState.updatedAt} loading={fleaMarketState.loading} /> : activeTab === "무기 프리셋" ? <WeaponPresetsPage marketItems={fleaMarketState.items} onImportToLoadout={() => setActiveTab("장비 가치")} /> : activeTab === "설정" ? <SettingsPage questVisibility={questVisibility} setQuestVisibility={updateQuestVisibility} showCompletedQuests={showCompletedQuests} setShowCompletedQuests={updateShowCompletedQuests} showPastEventQuests={showPastEventQuests} setShowPastEventQuests={updateShowPastEventQuests} screenshotShortcut={screenshotShortcut} setScreenshotShortcut={updateScreenshotShortcut} screenshotDelayMs={screenshotDelayMs} setScreenshotDelayMs={updateScreenshotDelayMs} screenshotShortcutStatus={screenshotShortcutStatus} screenshotFolder={screenshotFolder} setScreenshotFolder={updateScreenshotFolder} itemScannerEnabled={itemScannerEnabled} setItemScannerEnabled={updateItemScannerEnabled} itemScannerStatus={itemScannerStatus} itemScannerRestarting={itemScannerRestarting} restartItemScanner={() => { void restartItemScanner(); }} defaultMapMarkerCategories={defaultMapMarkerCategories} setDefaultMapMarkerCategories={updateDefaultMapMarkerCategories} /> : activeTab === "필요 아이템" ? <NeededItemsPage profile={profile} completedQuests={completedQuests} onMaterialCountChange={(item, count) => updateProfile({ ...profile, hideoutMaterials: { ...profile.hideoutMaterials, [item]: count } })} onMaterialInRaidCountChange={(item, count) => updateProfile(withMaterialInRaidCount(profile, item, count))} /> : activeTab === "은신처" ? <HideoutPage profile={profile} onLevelChange={(station, level) => updateProfile({ ...profile, hideout: { ...profile.hideout, [station]: level } })} onMaterialCountChange={(item, count) => updateProfile({ ...profile, hideoutMaterials: { ...profile.hideoutMaterials, [item]: count } })} onMaterialInRaidCountChange={(item, count) => updateProfile(withMaterialInRaidCount(profile, item, count))} onBuild={(station, level, costs, firCosts) => updateProfile({ ...profile, hideout: { ...profile.hideout, [station]: level }, hideoutMaterials: Object.fromEntries(Object.entries(profile.hideoutMaterials).map(([item, count]) => [item, Math.max(0, count - (costs[item] ?? 0))])), hideoutMaterialsInRaid: Object.fromEntries(Object.entries(profile.hideoutMaterialsInRaid).map(([item, count]) => [item, Math.max(0, count - (firCosts[item] ?? 0))])) })} traderLevelFor={(id) => { const names: Record<string, string> = { "54cb50c76803fa8b248b4571": "Prapor", "54cb57776803fa99248b456e": "Therapist", "58330581ace78e27b8b10cee": "Skier", "5935c25fb3acc3127c3d8cd9": "Peacekeeper", "5a7c2eca46aef81a7ca2145d": "Mechanic", "5ac3b934156ae10c4430e83c": "Ragman", "5c0647fdd443bc2504c2d371": "Jaeger" }; const trader = names[id]; return trader ? traderLevel(trader, profile.traderRep[trader] ?? 0, profile.level, profile.traderSales[trader] ?? 0) : null; }} /> : activeTab === "방탄판" ? <ItemsPage filterType="armorPlate" marketItems={fleaMarketState.items} /> : activeTab === "방탄 장비" ? <ItemsPage filterType="armor" marketItems={fleaMarketState.items} /> : activeTab === "아이템" ? <ItemsPage marketItems={fleaMarketState.items} /> : activeTab === "퀘스트" ? <QuestsPage completed={completedQuests} setCompleted={setCompletedQuests} completedAt={completedQuestAt} setCompletedAt={setCompletedQuestAt} activeQuests={activeQuests} setQuestActive={updateQuestActive} failedQuests={failedQuests} setQuestFailed={updateQuestFailed} setFailedQuests={setFailedQuests} autoFailedSourcesByTarget={autoFailedSourcesByTarget} setAutoFailedSourcesByTarget={setAutoFailedSourcesByTarget} profile={profile} updateProfile={updateProfile} questVisibility={questVisibility} showCompletedQuests={showCompletedQuests} showPastEventQuests={showPastEventQuests} storyProgress={storyProgress} updateStoryProgress={updateStoryProgress} /> : <ComingSoon tab={activeTab} />}</PageErrorBoundary>
      </main>
      {runtimeError && <RuntimeErrorNotice error={runtimeError} onDismiss={() => setRuntimeError(null)} />}
    </div>
  );
}

function mapNameKey(value: string) {
  const key = value.toLowerCase().replace(/\([^)]*\)/g, "").replace(/\bnight\b|\bday\b/g, "").replace(/[^a-z]/g, "");
  return key === "lab" || key === "thelab" ? "labs" : key === "streetsoftarkov" ? "streets" : key;
}
function questMatchesMap(quest: QuestRecord, map: MapOption) {
  if (!quest.map) return false;
  const mapKey = mapNameKey(map.normalizedName);
  return quest.map.split(/,|\bor\b/i).some((name) => mapNameKey(name.trim()) === mapKey);
}
function questReferenceCategories(quest: QuestRecord): Set<MarkerCategoryId> {
  const text = [...questObjectives(quest), ...questObjectives(quest, true)].map((objective) => objective.text).join(" ").toLowerCase();
  const categories = new Set<MarkerCategoryId>();
  if (/extract|survive and extract|evacuate/.test(text)) ["extracts", "pmcExtracts", "scavExtracts", "coopExtracts"].forEach((id) => categories.add(id as MarkerCategoryId));
  if (/eliminate|kill|neutralize|defeat/.test(text)) ["bosses", "pmcSpawns", "scavSpawns", "sniperScavs"].forEach((id) => categories.add(id as MarkerCategoryId));
  if (/switch|lever|power station|electric|generator/.test(text)) categories.add("switches");
  if (/locate|find|obtain|stash|mark|plant|place|search/.test(text)) ["lootContainers", "lootLoose", "hazards", "switches"].forEach((id) => categories.add(id as MarkerCategoryId));
  return categories;
}
function questMarkerCategoryMatches(category: MarkerCategoryId, categories: Set<MarkerCategoryId>) {
  return categories.has(category) || (categories.has("lootContainers") && category.startsWith("lootContainer:"));
}
const genericQuestMarkerWords = new Set(["eliminate", "kill", "neutralize", "defeat", "survive", "extract", "evacuate", "locate", "find", "obtain", "stash", "mark", "plant", "place", "search", "visit", "use", "activate", "turn", "on", "the", "and", "from", "with", "for", "at", "to", "of", "a", "an", "all", "any", "area", "areas", "location", "locations", "site", "zone", "point", "map", "item", "items", "quest", "objective", "scav", "scavs", "pmc", "pmcs", "boss", "처치", "제거", "사살", "생존", "탈출", "대피", "위치", "찾기", "찾아", "획득", "보관", "표시", "설치", "수색", "방문", "사용", "작동", "지역", "구역", "아이템", "퀘스트", "목표"]);
function questMarkerKeywords(quest: QuestRecord): Set<string>[] {
  const mapWords = new Set((quest.map ?? "").toLocaleLowerCase().split(/[^a-z0-9\uAC00-\uD7A3]+/).filter(Boolean));
  return [...questObjectives(quest).map((objective) => objective.text), ...questObjectives(quest, true).map((objective) => objective.text)]
    .map((text) => new Set(text.toLocaleLowerCase().split(/[^a-z0-9\uAC00-\uD7A3]+/).map((word) => word.trim()).filter((word) => word.length >= 2 && !genericQuestMarkerWords.has(word) && !mapWords.has(word) && !/^\d+$/.test(word))))
    .filter((keywords) => keywords.size > 0);
}
function markerMatchesQuest(marker: MapMarker, keywordGroups: Set<string>[]) {
  const markerWords = new Set(`${marker.label} ${marker.searchText ?? ""}`.toLocaleLowerCase().split(/[^a-z0-9\\uAC00-\\uD7A3]+/).filter(Boolean));
  return keywordGroups.some((keywords) => [...keywords].some((keyword) => markerWords.has(keyword) || (keyword.length > 4 && keyword.endsWith("s") && markerWords.has(keyword.slice(0, -1)))));
}

type ShopOffer = { id: string; kind: "cash" | "barter"; traderId: string; itemId: string; count: number; price: number | null; priceRUB: number | null; currency: string | null; currencyItem: string | null; minTraderLevel: number; buyLimit: number | null; taskUnlock: { id: string; name: string; url: string } | null; requiredItems: { itemId: string; count: number }[] };
type ShopItem = { id: string; name: string; normalizedName: string; icon: string; wikiLink: string };
type ShopPayload = { modes: Record<"PVP" | "PVE", { traders: { id: string; name: string; normalizedName: string; currency: string; imageLink: string }[]; offers: ShopOffer[]; items: Record<string, ShopItem> }> };

function ShopPage({ mode }: { mode: GameMode }) {
  const [payload, setPayload] = useState<ShopPayload | null>(null);
  const [catalogItems, setCatalogItems] = useState<Record<string, ShopItem>>({});
  const [selectedTraderId, setSelectedTraderId] = useState("");
  const [loyaltyLevel, setLoyaltyLevel] = useState<"all" | "1" | "2" | "3" | "4">("all");
  const [category, setCategory] = useState<"all" | "cash" | "barter">("all");
  const [query, setQuery] = useState("");
  const [selectedOfferId, setSelectedOfferId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/shop.json").then((response) => { if (!response.ok) throw new Error("상점 데이터를 불러오지 못했습니다."); return response.json() as Promise<ShopPayload>; })
      .then((data) => { if (!cancelled) { setPayload(data); setSelectedTraderId(data.modes[mode].traders[0]?.id ?? ""); } })
      .catch((reason) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "상점 데이터를 불러오지 못했습니다."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [mode]);

  useEffect(() => {
    fetch("/items.json").then((response) => response.json()).then((items: ShopItem[]) => setCatalogItems(Object.fromEntries(items.map((item) => [item.id, item])))).catch(() => setCatalogItems({}));
  }, []);

  const shop = payload?.modes[mode];
  const traders = (shop?.traders ?? []).filter((trader) => shop?.offers.some((offer) => offer.traderId === trader.id));
  const selectedTrader = traders.find((trader) => trader.id === selectedTraderId) ?? traders[0];
  const itemById = useMemo(() => ({ ...(shop?.items ?? {}), ...catalogItems }), [shop, catalogItems]);
  const filteredOffers = useMemo(() => (shop?.offers ?? []).filter((offer) => offer.traderId === (selectedTrader?.id ?? selectedTraderId) && (loyaltyLevel === "all" || offer.minTraderLevel === Number(loyaltyLevel)) && (category === "all" || offer.kind === category) && (itemById[offer.itemId]?.name ?? "").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a, b) => (itemById[a.itemId]?.name ?? "").localeCompare(itemById[b.itemId]?.name ?? "") || a.minTraderLevel - b.minTraderLevel), [shop, selectedTrader, selectedTraderId, loyaltyLevel, category, itemById, query]);
  const selectedOffer = filteredOffers.find((offer) => offer.id === selectedOfferId) ?? filteredOffers[0];
  const selectedItem = selectedOffer ? itemById[selectedOffer.itemId] : undefined;
  const currencyText = (offer: ShopOffer) => offer.currency === "RUB" ? "₽" : offer.currency === "USD" ? "$" : offer.currency === "EUR" ? "€" : offer.currency ?? "";
  const openQuest = (event: React.MouseEvent<HTMLAnchorElement>, url: string) => { if (isTauri()) { event.preventDefault(); void openUrl(url).catch((reason) => console.error("Failed to open shop unlock quest", reason)); } };

  return <section className="page-content shop-page"><header className="page-heading"><div><span className="eyebrow">FIELD GUIDE · TRADERS</span><h1>상점</h1><p>{mode === "PVE" ? "PvE" : "PvP"} 모드의 상인별 구매·교환 목록과 아이템 해금 조건입니다.</p></div><span className="item-catalog-total">{filteredOffers.length.toLocaleString()}개 판매</span></header>
        <nav className="trader-carousel shop-trader-carousel" aria-label="상인 선택">{traders.map((trader) => <button type="button" key={trader.id} className={`trader-carousel-card ${selectedTrader?.id === trader.id ? "active" : ""}`} onClick={() => { setSelectedTraderId(trader.id); setSelectedOfferId(""); setLoyaltyLevel("all"); }}><img className="trader-portrait" src={`/images/traders/${trader.normalizedName}.webp`} alt="" onError={(event) => { event.currentTarget.style.display = "none"; }} /><b>{trader.name}</b><small>{shop?.offers.filter((offer) => offer.traderId === trader.id).length ?? 0}개 판매</small></button>)}</nav>    <div className="shop-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="판매 아이템 검색" /><label className="shop-loyalty-filter">평판 등급<select value={loyaltyLevel} onChange={(event) => setLoyaltyLevel(event.target.value as typeof loyaltyLevel)}><option value="all">전체 등급</option>{[1, 2, 3, 4].map((level) => <option key={level} value={String(level)}>LL{level}</option>)}</select></label><span>{filteredOffers.length.toLocaleString()}개</span><div className="shop-mode-tabs"><button type="button" className={category === "all" ? "active" : ""} onClick={() => setCategory("all")}>전체</button><button type="button" className={category === "cash" ? "active" : ""} onClick={() => setCategory("cash")}>구매</button><button type="button" className={category === "barter" ? "active" : ""} onClick={() => setCategory("barter")}>교환</button></div></div>
    {loading ? <div className="polymarket-empty">상점 목록을 불러오는 중입니다…</div> : error ? <div className="polymarket-empty">{error}</div> : <div className="shop-layout"><div className="shop-offer-grid">{filteredOffers.map((offer) => { const item = itemById[offer.itemId]; return <button type="button" className={`shop-offer-card ${selectedOffer?.id === offer.id ? "selected" : ""}`} key={offer.id} onClick={() => setSelectedOfferId(offer.id)}><span className="shop-offer-level">LL{offer.minTraderLevel}</span><img className="shop-offer-image" src={item?.icon ?? ""} alt="" loading="lazy" /><strong className="shop-offer-name">{item?.name ?? "알 수 없는 아이템"}</strong><span className="shop-offer-price">{offer.kind === "cash" ? `${offer.price?.toLocaleString() ?? "—"} ${currencyText(offer)}` : "교환"}</span>{offer.taskUnlock && <small className="shop-offer-unlock">퀘스트 해금</small>}</button>; })}{!filteredOffers.length && <div className="polymarket-empty">조건에 맞는 판매 아이템이 없습니다.</div>}</div>
      {selectedOffer && selectedItem && <aside className="shop-offer-detail"><div className="shop-detail-image"><img src={selectedItem.icon} alt="" /></div><span className="eyebrow">{selectedOffer.kind === "cash" ? "CASH OFFER" : "BARTER OFFER"}</span><h2>{selectedItem.name}</h2><div className="shop-detail-price">{selectedOffer.kind === "cash" ? `${selectedOffer.price?.toLocaleString() ?? "—"} ${currencyText(selectedOffer)}` : `${selectedOffer.count}개 교환`}</div><dl><div><dt>상인 레벨</dt><dd>LL{selectedOffer.minTraderLevel}</dd></div>{selectedOffer.buyLimit != null && <div><dt>구매 제한</dt><dd>{selectedOffer.buyLimit.toLocaleString()}개</dd></div>}{selectedOffer.taskUnlock && <div><dt>해금 퀘스트</dt><dd>{selectedOffer.taskUnlock.url ? <a className="shop-unlock-quest-link" href={selectedOffer.taskUnlock.url} target="_blank" rel="noreferrer" onClick={(event) => openQuest(event, selectedOffer.taskUnlock!.url)}>{selectedOffer.taskUnlock.name}</a> : selectedOffer.taskUnlock.name}</dd></div>}</dl>{selectedOffer.kind === "barter" && <div className="shop-requirements"><strong>필요한 교환품</strong>{selectedOffer.requiredItems.map((required, index) => { const item = itemById[required.itemId]; return <div key={`${required.itemId}-${index}`}><img src={item?.icon ?? ""} alt="" /><span>{item?.name ?? "아이템"}</span><b>× {required.count}</b></div>; })}</div>}{selectedItem.wikiLink && <a className="item-wiki-link" href={selectedItem.wikiLink} target="_blank" rel="noreferrer" onClick={(event) => openQuest(event, selectedItem.wikiLink)}>아이템 위키 ↗</a>}</aside>}</div>}
  </section>;
}

type BossHealth = { head: number; thorax: number; stomach: number; arms: number; legs: number; total: number };
type BossWikiItem = { name: string; itemId: string | null; icon: string | null };
type BossDetail = { name: string; wikiLink: string; health: BossHealth | null; followerHealth: BossHealth[]; weapons: BossWikiItem[]; ammo: BossWikiItem[]; carriedItems: BossWikiItem[] };
type BossListing = { mob: string; bossName: string; maps: { name: string; locations: string[]; chances: number[] }[]; companions: string[] };

function BossHealthPanel({ health, title }: { health: BossHealth; title: string }) {
  const parts: [string, number][] = [["머리", health.head], ["흉부", health.thorax], ["복부", health.stomach], ["왼팔", health.arms], ["오른팔", health.arms], ["왼다리", health.legs], ["오른다리", health.legs]];
  return <section className="boss-health-panel"><header><strong>{title}</strong><b>총 {health.total} HP</b></header><div className="boss-health-grid">{parts.map(([name, value]) => <div key={name}><span>{name}</span><strong>{value}</strong></div>)}</div></section>;
}

function BossEquipmentList({ title, items }: { title: string; items: BossWikiItem[] }) {
  return <section className="boss-equipment-section"><header><strong>{title}</strong><span>{items.length}종</span></header>{items.length ? <div className="boss-equipment-grid">{items.map((item, index) => <div className="boss-equipment-item" key={`${item.name}-${index}`}>{item.icon ? <img src={item.icon} alt="" loading="lazy" /> : <span className="boss-item-placeholder"><Backpack size={18} /></span>}<strong>{item.name}</strong></div>)}</div> : <p className="boss-empty-detail">위키에 등록된 정보가 없습니다.</p>}</section>;
}

function BossDetailPanel({ listing, detail, onEdit }: { listing: BossListing; detail?: BossDetail; onEdit: () => void }) {
  if (!detail) return <aside className="boss-detail-panel"><span className="eyebrow">WIKI DATA</span><h2>{listing.bossName}</h2><p>이 보스의 영문 위키 상세 데이터를 아직 연결하지 못했습니다.</p><div className="boss-map-tags">{listing.maps.map((map) => <span key={map.name}>{map.name}</span>)}</div></aside>;
  return <aside className="boss-detail-panel"><header className="boss-detail-heading"><div><span className="eyebrow">BOSS DOSSIER · ENGLISH WIKI</span><h2>{listing.bossName}</h2><p>{listing.maps.map((map) => map.name).join(" · ")}</p><small>무장과 탄약은 영문 위키에 기재된 가능 구성이며 실제 출현 구성과 다를 수 있습니다.</small></div><div className="boss-detail-actions"><button type="button" onClick={onEdit}>출현 정보 수정</button><a href={detail.wikiLink} target="_blank" rel="noreferrer">영문 위키 ↗</a></div></header>
    <div className="boss-appearance-list">{listing.maps.map((map) => <div key={map.name}><strong>{map.name}</strong><span>{map.locations.join(" · ") || "구역 미상"}</span>{map.chances.length > 0 && <b>{map.chances.map((chance) => `${Math.round(chance * 100)}%`).join(" / ")}</b>}</div>)}</div>
    {detail.health ? <BossHealthPanel health={detail.health} title="보스 부위별 체력" /> : <p className="boss-empty-detail">영문 위키에서 체력 정보를 찾지 못했습니다.</p>}
    {detail.followerHealth.map((health, index) => <BossHealthPanel key={`follower-${index}`} health={health} title={`호위 병력 체력 ${detail.followerHealth.length > 1 ? index + 1 : ""}`} />)}
    <BossEquipmentList title="무장" items={detail.weapons} />
    <BossEquipmentList title="탄약" items={detail.ammo} />
    <BossEquipmentList title="보유 장비 및 아이템" items={detail.carriedItems} />
    {listing.companions.length > 0 && <section className="boss-equipment-section"><header><strong>맵 데이터상 동행 개체</strong></header><div className="boss-map-tags">{listing.companions.map((name) => <span key={name}>{name}</span>)}</div></section>}
  </aside>;
}

function BossPage() {
  const [listings, setListings] = useState<BossListing[]>([]);
  const [details, setDetails] = useState<Record<string, BossDetail>>({});
  const [query, setQuery] = useState("");
  const [selectedMob, setSelectedMob] = useState("");
  const [editMaps, setEditMaps] = useState<{ name: string; locations: string; chances: string }[] | null>(null);
  const [bossOverrides, setBossOverrides] = useState<Record<string, BossListing["maps"]>>(() => { try { return JSON.parse(localStorage.getItem("fieldnote.bossAppearanceOverrides") ?? "{}"); } catch { return {}; } });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/maps/regular.json"), fetch("/boss-details.json")]).then(async ([mapsResponse, detailResponse]) => {
      if (!mapsResponse.ok || !detailResponse.ok) throw new Error("저장된 보스 자료를 읽지 못했습니다.");
      const [payload, bossDetails] = await Promise.all([mapsResponse.json() as Promise<Record<string, TarkovMap>>, detailResponse.json() as Promise<Record<string, BossDetail>>]);
      const wrappedMaps = (payload as unknown as { data?: { maps?: Record<string, TarkovMap> } }).data?.maps;
      const merged = new globalThis.Map<string, BossListing>();
      for (const map of Object.values(wrappedMaps ?? payload)) for (const boss of map.bosses ?? []) {
        if (!boss.mob || !bossDetails[boss.mob]) continue;
        const listing = merged.get(boss.mob) ?? { mob: boss.mob, bossName: getBossDisplayName(boss.mob), maps: [], companions: [] };
        let mapListing = listing.maps.find((entry) => entry.name === getMapDisplayName(map));
        if (!mapListing) { mapListing = { name: getMapDisplayName(map), locations: [], chances: [] }; listing.maps.push(mapListing); }
        for (const location of boss.spawnLocations ?? []) {
          const name = getMapLocationDisplayName(location.name);
          if (name !== "이름 없는 지점" && !mapListing.locations.includes(name)) mapListing.locations.push(name);
        }
        if (typeof boss.spawnChance === "number" && !mapListing.chances.includes(boss.spawnChance)) mapListing.chances.push(boss.spawnChance);
        for (const companion of [...(boss.escorts ?? []), ...(boss.supports ?? [])]) {
          const name = getBossDisplayName(companion.mob);
          if (companion.mob && !listing.companions.includes(name)) listing.companions.push(name);
        }
        merged.set(boss.mob, listing);
      }
      const goonSquad = merged.get("bossKnight");
      if (goonSquad) for (const [mob, bossName, companions] of [["bossBirdEye", "버드아이", ["나이트", "빅파이프"]], ["bossBigPipe", "빅파이프", ["나이트", "버드아이"]]] as [string, string, string[]][]) {
        if (bossDetails[mob]) merged.set(mob, { mob, bossName, maps: goonSquad.maps.map((map) => ({ ...map })), companions });
      }
      if (!cancelled) { setDetails(bossDetails); const rows = [...merged.values()].map((listing) => ({ ...listing, maps: bossOverrides[listing.mob] ?? listing.maps })).sort((a, b) => a.bossName.localeCompare(b.bossName)); setListings(rows); setSelectedMob((current) => current || rows[0]?.mob || ""); }
    }).catch((reason) => { if (!cancelled) setError(reason instanceof Error ? reason.message : "보스 자료를 불러오지 못했습니다."); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);

  const openBossAppearanceEditor = (listing: BossListing) => setEditMaps(listing.maps.map((map) => ({ name: map.name, locations: map.locations.join(", "), chances: map.chances.map((chance) => String(Math.round(chance * 10000) / 100)).join(", ") })));
  const saveBossAppearance = () => {
    if (!selected) return;
    const maps = (editMaps ?? []).map((map) => ({ name: map.name.trim(), locations: map.locations.split(/[,\n]/).map((value) => value.trim()).filter(Boolean), chances: map.chances.split(/[,\n]/).map((value) => Number(value.trim().replace(/%$/, ""))).filter((value) => Number.isFinite(value) && value >= 0).map((value) => value / 100) })).filter((map) => map.name);
    const nextOverrides = { ...bossOverrides, [selected.mob]: maps };
    setBossOverrides(nextOverrides); localStorage.setItem("fieldnote.bossAppearanceOverrides", JSON.stringify(nextOverrides));
    setListings((current) => current.map((listing) => listing.mob === selected.mob ? { ...listing, maps } : listing));
    setEditMaps(null);
  };

  const filtered = useMemo(() => listings.filter((listing) => `${listing.bossName} ${listing.maps.map((map) => `${map.name} ${map.locations.join(" ")}`).join(" ")} ${listing.companions.join(" ")}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())), [listings, query]);
  const selected = filtered.find((listing) => listing.mob === selectedMob) ?? filtered[0];

  return <section className="page-content boss-page"><header className="page-heading"><div><span className="eyebrow">FIELD GUIDE · BOSSES</span><h1>보스</h1><p>보스를 선택하면 영문 위키 기준 무장, 탄약, 장비와 부위별 체력을 확인합니다.</p></div><span className="item-catalog-total">{filtered.length}명</span></header>
    <div className="boss-toolbar"><label><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="보스 또는 출현 지역 검색" /></label></div>
    {loading ? <div className="polymarket-empty">보스 데이터를 불러오는 중입니다…</div> : error ? <div className="polymarket-empty">{error}</div> : <div className="boss-browser"><nav className="boss-select-list" aria-label="보스 선택">{filtered.map((listing) => <button type="button" key={listing.mob} className={`boss-select-card ${selected?.mob === listing.mob ? "active" : ""}`} onClick={() => setSelectedMob(listing.mob)}><span className="boss-mark"><Crosshair size={17} /></span><span><strong>{listing.bossName}</strong><small>{listing.maps.map((map) => map.name).join(" · ")}</small></span></button>)}{filtered.length === 0 && <div className="polymarket-empty">조건에 맞는 보스가 없습니다.</div>}</nav>{selected && <BossDetailPanel listing={selected} detail={details[selected.mob]} onEdit={() => openBossAppearanceEditor(selected)} />}</div>}
    {editMaps && selected && <div className="boss-editor-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditMaps(null); }}><section className="boss-editor" role="dialog" aria-modal="true" aria-labelledby="boss-editor-title"><header><div><span className="eyebrow">BOSS APPEARANCE</span><h2 id="boss-editor-title">{selected.bossName} 출현 정보</h2></div><button type="button" onClick={() => setEditMaps(null)} aria-label="닫기"><X size={18} /></button></header><p>확률은 %로 입력하고, 여러 장소와 확률은 쉼표로 구분하세요.</p><div className="boss-editor-rows">{editMaps.map((map, index) => <div className="boss-editor-row" key={index}><label>맵 이름<input value={map.name} onChange={(event) => setEditMaps((current) => current?.map((entry, itemIndex) => itemIndex === index ? { ...entry, name: event.target.value } : entry) ?? null)} /></label><label>출현 장소<input value={map.locations} placeholder="예: 기숙사, 신골조" onChange={(event) => setEditMaps((current) => current?.map((entry, itemIndex) => itemIndex === index ? { ...entry, locations: event.target.value } : entry) ?? null)} /></label><label>출현 확률 (%)<input value={map.chances} placeholder="예: 35, 42.5" onChange={(event) => setEditMaps((current) => current?.map((entry, itemIndex) => itemIndex === index ? { ...entry, chances: event.target.value } : entry) ?? null)} /></label><button type="button" className="boss-editor-remove" onClick={() => setEditMaps((current) => current?.filter((_, itemIndex) => itemIndex !== index) ?? null)}>맵 삭제</button></div>)}</div><button type="button" className="boss-editor-add" onClick={() => setEditMaps((current) => [...(current ?? []), { name: "", locations: "", chances: "" }])}>맵 추가</button><footer><button type="button" onClick={() => setEditMaps(null)}>취소</button><button type="button" className="primary" onClick={saveBossAppearance}>저장</button></footer></section></div>}
  </section>;
}

class PageErrorBoundary extends Component<{ children: ReactNode; pageName: string }, { error: Error | null; componentStack: string; copied: boolean }> {
  state = { error: null as Error | null, componentStack: "", copied: false };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error(`${this.props.pageName} page crashed`, error, info.componentStack); this.setState({ componentStack: info.componentStack ?? "" }); }
  copyErrorReport = async () => {
    const error = this.state.error;
    if (!error) return;
    const report = [`FIELDNOTE 오류 보고`, `탭: ${this.props.pageName}`, `발생 시각: ${new Date().toLocaleString("ko-KR")}`, `오류: ${error.message}`, `코드 스택: ${error.stack ?? "없음"}`, `화면 구성 스택: ${this.state.componentStack || "없음"}`].join("\n\n");
    try { await navigator.clipboard.writeText(report); this.setState({ copied: true }); }
    catch { window.prompt("아래 오류 정보를 복사해 개발자에게 전달해 주세요.", report); }
  };
  render() {
    if (this.state.error) return <section className="page-content app-error-page" role="alert"><div className="map-error-panel"><span className="eyebrow">APPLICATION ERROR · {this.props.pageName}</span><h2>{this.props.pageName} 화면에서 오류가 발생했습니다.</h2><p>오류가 발생한 상황과 아래 코드 정보를 개발자에게 전달해 주세요.</p><pre>{this.state.error.message}</pre><details><summary>코드 및 화면 정보 보기</summary><pre>{this.state.error.stack ?? "오류 스택 정보가 없습니다."}{this.state.componentStack}</pre></details><button type="button" onClick={() => void this.copyErrorReport()}>{this.state.copied ? "오류 정보 복사됨" : "오류 정보 복사"}</button></div></section>;
    return this.props.children;
  }
}

function RuntimeErrorNotice({ error, onDismiss }: { error: { page: string; message: string; stack: string }; onDismiss: () => void }) {
  const [copied, setCopied] = useState(false);
  const report = [`FIELDNOTE 오류 보고`, `탭: ${error.page}`, `발생 시각: ${new Date().toLocaleString("ko-KR")}`, `오류: ${error.message}`, `코드 스택: ${error.stack || "없음"}`].join("\n\n");
  const copyReport = async () => {
    try { await navigator.clipboard.writeText(report); setCopied(true); }
    catch { window.prompt("아래 오류 정보를 복사해 개발자에게 전달해 주세요.", report); }
  };
  return <aside className="runtime-error-notice" role="alert"><header><strong>오류가 발생했습니다 · {error.page}</strong><button type="button" aria-label="오류 메시지 닫기" onClick={onDismiss}><X size={15} /></button></header><p>오류가 발생한 상황과 오류 코드를 개발자에게 전달해 주세요.</p><pre>{error.message}</pre><div><button type="button" onClick={() => void copyReport()}>{copied ? "오류 정보 복사됨" : "오류 정보 복사"}</button></div></aside>;
}

function MapsPage({ completedQuests, activeQuests, screenshotShortcutStatus, defaultVisibleCategories }: { completedQuests: Set<number>; activeQuests: Set<number>; screenshotShortcutStatus: string; defaultVisibleCategories: Record<string, MarkerCategoryId[]> }) {
  const [maps, setMaps] = useState<MapOption[]>([]);
  const [selectedName, setSelectedName] = useState(() => { try { return localStorage.getItem("fieldnote.lastSelectedMap") ?? ""; } catch { return ""; } });
  const [selectedFloorId, setSelectedFloorId] = useState("");
  const [mapZoom, setMapZoom] = useState(1);
  const [mapPan, setMapPan] = useState({ x: 0, y: 0 });
  const [mapViewport, setMapViewport] = useState({ width: 0, height: 0 });
  const [isMapPanning, setIsMapPanning] = useState(false);
  const mapCanvasRef = useRef<HTMLDivElement>(null);
  const mapPanStart = useRef<{ pointerId: number; clientX: number; clientY: number; panX: number; panY: number; moved: boolean } | null>(null);
  const defaultAppliedMarkerIds = useRef(new Set<string>());
  const suppressMapClick = useRef(false);
  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<"live" | "cached">("cached");
  const [error, setError] = useState("");
  const [hiddenMarkers, setHiddenMarkers] = useState<Set<string>>(() => new Set());
  const [expandedCategories, setExpandedCategories] = useState<Set<MarkerCategoryId>>(() => new Set());
  const [expandedQuestMarkerGroups, setExpandedQuestMarkerGroups] = useState<Set<string>>(() => new Set());
  const [markerSearch, setMarkerSearch] = useState("");
  const [selectedMarker, setSelectedMarker] = useState<MapMarker | null>(null);
  const [markerNameDraft, setMarkerNameDraft] = useState("");
  const [markerCategoryDraft, setMarkerCategoryDraft] = useState<MarkerCategoryId>("userQuest");
  const [markerXDraft, setMarkerXDraft] = useState("");
  const [markerYDraft, setMarkerYDraft] = useState("");
  const [markerZDraft, setMarkerZDraft] = useState("");
  const [markerLabelOverrides, setMarkerLabelOverrides] = useState<Record<string, Record<string, string>>>(() => { try { return JSON.parse(localStorage.getItem("fieldnote.mapMarkerLabels") ?? "{}"); } catch { return {}; } });
  const [markerCategoryOverrides, setMarkerCategoryOverrides] = useState<Record<string, Record<string, MarkerCategoryId>>>(() => { try { return JSON.parse(localStorage.getItem("fieldnote.mapMarkerCategories") ?? "{}"); } catch { return {}; } });
  const [markerPositionOverrides, setMarkerPositionOverrides] = useState<Record<string, Record<string, MapPosition>>>(() => { try { return JSON.parse(localStorage.getItem("fieldnote.mapMarkerPositions") ?? "{}"); } catch { return {}; } });
  const [deletedMarkersByMap, setDeletedMarkersByMap] = useState<Record<string, string[]>>(() => { try { return JSON.parse(localStorage.getItem("fieldnote.deletedMapMarkers") ?? "{}"); } catch { return {}; } });
  const mapCursorCoordinatesRef = useRef<HTMLOutputElement>(null);
  const [questPayload, setQuestPayload] = useState<QuestPayload | null>(null);
  const [storyEditsForMap, setStoryEditsForMap] = useState<Record<string, unknown>>({});
  const [focusedQuestId, setFocusedQuestId] = useState<number | null>(null);
  const [userQuestPinsByMap, setUserQuestPinsByMap] = useState<Record<string, MapMarker[]>>(() => {
    try { return JSON.parse(localStorage.getItem(USER_QUEST_PINS_KEY) ?? "{}"); } catch { return {}; }
  });
  const [isAddingUserQuestPin, setIsAddingUserQuestPin] = useState(false);
  const [userQuestPinLabel, setUserQuestPinLabel] = useState("퀘스트 목표");
  const [screenshotStatus, setScreenshotStatus] = useState("");
  const [playerScreenshot, setPlayerScreenshot] = useState<ParsedTarkovScreenshot | null>(() => {
    try { return JSON.parse(localStorage.getItem("fieldnote.latest-player-screenshot") ?? "null") as ParsedTarkovScreenshot | null; } catch { return null; }
  });

  useEffect(() => {
    const handleScreenshot = (event: Event) => {
      const detail = (event as CustomEvent<ParsedTarkovScreenshot>).detail;
      if (!detail) return;
      setPlayerScreenshot(detail);
      setScreenshotStatus(`${detail.name} · X ${detail.x.toFixed(2)} / Y ${detail.y.toFixed(2)} / Z ${detail.z.toFixed(2)} · 방향 ${((detail.yaw + 360) % 360).toFixed(1)}°`);
    };
    window.addEventListener("fieldnote-screenshot-location", handleScreenshot);
    return () => window.removeEventListener("fieldnote-screenshot-location", handleScreenshot);
  }, []);

  useEffect(() => {
    if (!selectedName) return;
    try { localStorage.setItem("fieldnote.lastSelectedMap", selectedName); } catch { /* Storage can be unavailable in restricted webviews. */ }
  }, [selectedName]);

  useEffect(() => {
    let cancelled = false;
    void loadStoryChapterEdits().then((edits) => { if (!cancelled) setStoryEditsForMap(edits); }).catch((reason) => console.error("Failed to load story edits for map markers", reason));
    const handleStoryUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ chapter: string; edit: StoryChapterEdit }>).detail;
      if (detail?.chapter) setStoryEditsForMap((current) => ({ ...current, [detail.chapter]: detail.edit }));
    };
    window.addEventListener("fieldnote-story-chapter-updated", handleStoryUpdate);
    return () => { cancelled = true; window.removeEventListener("fieldnote-story-chapter-updated", handleStoryUpdate); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/quests/quests.en.json").then((response) => response.json() as Promise<QuestPayload>).then((payload) => {
      let edits: Record<number, Partial<QuestRecord>> = {};
      try { edits = JSON.parse(localStorage.getItem("fieldnote.questEdits") ?? "{}"); } catch { /* Ignore invalid saved quest edits. */ }
      const quests = payload.quests.map((quest) => ({ ...quest, ...(edits[quest.id] ?? {}) }));
      quests.push(...Object.values(edits).filter((edit) => edit.id && !payload.quests.some((quest) => quest.id === edit.id)) as QuestRecord[]);
      if (!cancelled) setQuestPayload({ ...payload, quests });
    }).catch((reason) => console.error("Failed to load quests for map markers", reason));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadMaps() {
      try {
        const [catalogResponse, cachedResponse, questMarkersResponse] = await Promise.all([
          fetch("/maps/catalog.json"),
          fetch("/maps/regular.json"),
          fetch("/maps/quest-markers.json"),
        ]);
        if (!catalogResponse.ok || !cachedResponse.ok || !questMarkersResponse.ok) throw new Error("저장된 맵 자료를 읽지 못했습니다.");
        const catalog = (await catalogResponse.json()) as MapCatalogEntry[];
        const cachedPayload = await cachedResponse.json();
        const questMarkerPayload = await questMarkersResponse.json() as { markers: QuestObjectiveMapMarker[] };
        const attachQuestMarkers = (sourceMaps: TarkovMap[]) => sourceMaps.map((map) => ({ ...map, questMarkers: questMarkerPayload.markers.filter((marker) => marker.map === map.normalizedName) }));
        const cachedMaps = attachQuestMarkers(Object.values((cachedPayload.data?.maps ?? cachedPayload) as Record<string, TarkovMap>));
        const cachedOptions = toMapOptions(cachedMaps, catalog);
        if (!cancelled) {
          setMaps(cachedOptions);
          setSelectedName((current) => current && cachedOptions.some((map) => map.normalizedName === current) ? current : cachedOptions[0]?.normalizedName || "");
          setLoading(false);
        }

        try {
          const liveResponse = await fetch("https://json.tarkov.dev/regular/maps_ko");
          if (!liveResponse.ok) throw new Error(`API 응답 오류 (${liveResponse.status})`);
          const livePayload = await liveResponse.json();
          const liveMaps = attachQuestMarkers(Object.values((livePayload.data?.maps ?? livePayload.data) as Record<string, TarkovMap>));
          const liveOptions = toMapOptions(liveMaps, catalog);
          if (!liveOptions.length) throw new Error("API에서 맵 목록을 찾지 못했습니다.");
          if (!cancelled) {
            setMaps(liveOptions);
            setSource("live");
            setError("");
          }
        } catch {
          if (!cancelled) setError("Tarkov.dev에 연결할 수 없어 저장된 맵 데이터를 표시합니다.");
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "맵 데이터를 불러오지 못했습니다.");
          setLoading(false);
        }
      }
    }

    void loadMaps();
    return () => { cancelled = true; };
  }, []);

  const selectedMap = maps.find((map) => map.normalizedName === selectedName);
  const visibleCategoriesForMap = defaultVisibleCategories[selectedName] ?? defaultVisibleCategories["*"] ?? markerCategories.map((category) => category.id);
  const activeFloor = selectedMap?.floorLayers.find((floor) => floor.id === selectedFloorId) ?? selectedMap?.floorLayers[0];
  const groundFloor = selectedMap?.floorLayers[0];
  const showingUpperFloor = !!activeFloor && !!groundFloor && activeFloor.id !== groundFloor.id;
  const groundTileLayout = useMemo(() => showingUpperFloor && selectedMap && groundFloor ? getMapTileLayout(selectedMap, groundFloor) : null, [showingUpperFloor, selectedMap, groundFloor]);
  const tileLayout = useMemo(() => selectedMap && activeFloor ? getMapTileLayout(selectedMap, activeFloor) : null, [selectedMap, activeFloor]);
  const mapFrame = useMemo(() => {
    const ratio = tileLayout?.aspectRatio ?? selectedMap?.aspectRatio ?? 1;
    const width = Math.min(mapViewport.width, mapViewport.height * ratio);
    const height = ratio ? width / ratio : 0;
    return { width, height, left: (mapViewport.width - width) / 2, top: (mapViewport.height - height) / 2 };
  }, [mapViewport, tileLayout, selectedMap]);
  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(([entry]) => setMapViewport({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [selectedName, loading]);
  const mapCoordinateTransform = useMemo(() => selectedMap?.tileMap ? selectedMap.tileMap.transform.map((value) => value * 2 ** selectedMap.tileMap!.zoom) as [number, number, number, number] : undefined, [selectedMap]);
  const mapMarkers = useMemo(() => selectedMap ? getMapMarkers(selectedMap).filter((marker) => {
    if ((deletedMarkersByMap[selectedName] ?? []).includes(marker.id)) return false;
    if (marker.questId == null || !questPayload) return true;
    const quest = questPayload.quests.find((candidate) => candidate.id === marker.questId);
    return !!quest && questMatchesMap(quest, selectedMap);
  }).map((marker) => {
    const objectiveMarker = marker.questId == null ? undefined : selectedMap.questMarkers?.find((candidate) => marker.id === `quest:${candidate.questId}:${candidate.id}`);
    const quest = objectiveMarker && questPayload?.quests.find((candidate) => candidate.id === objectiveMarker.questId);
    const title = quest ? getQuestTitle(quest) : objectiveMarker?.questTitle;
    const objective = objectiveMarker && quest?.objectivesKo[objectiveMarker.objectiveIndex] || objectiveMarker?.objectiveEn;
    const label = title && objective ? `${title} · ${objective}` : marker.label;
    return { ...marker, position: markerPositionOverrides[selectedName]?.[marker.id] ?? marker.position, label: markerLabelOverrides[selectedName]?.[marker.id] ?? label, category: markerCategoryOverrides[selectedName]?.[marker.id] ?? marker.category, searchText: objectiveMarker ? `${marker.searchText ?? ""} ${quest?.title ?? objectiveMarker.questTitle} ${quest?.titleKo ?? ""} ${objective}` : marker.searchText };
  }) : [], [selectedMap, selectedName, questPayload, markerLabelOverrides, markerCategoryOverrides, markerPositionOverrides, deletedMarkersByMap]);
  const userQuestPins = userQuestPinsByMap[selectedName] ?? [];
  const storyMapMarkers = useMemo<MapMarker[]>(() => {
    const edits = storyEditsForMap as Record<string, StoryChapterEdit>;
    return Object.entries(edits).flatMap(([chapter, edit]) => {
      if (!edit || !Array.isArray(edit.markers)) return [];
      return edit.markers.filter((marker) => marker && marker.map === selectedName && typeof marker.label === "string" && marker.position && Number.isFinite(marker.position.x) && Number.isFinite(marker.position.z) && !(deletedMarkersByMap[selectedName] ?? []).includes(`quest:unlinked:story:${encodeURIComponent(chapter)}:${marker.id}`)).map((marker) => {
        const id = `quest:unlinked:story:${encodeURIComponent(chapter)}:${marker.id}`;
        const objectiveTitle = `${chapter} · 목표 ${(marker.objectiveIndex ?? 0) + 1}`;
        return { id, groupId: `story:${chapter}:${marker.objectiveIndex ?? 0}`, category: "userQuest" as const, label: markerLabelOverrides[selectedName]?.[id] ?? `${objectiveTitle} · ${marker.label}`, position: markerPositionOverrides[selectedName]?.[id] ?? marker.position, searchText: `${objectiveTitle} ${marker.label}`, questTitle: objectiveTitle };
      });
    });
  }, [selectedName, markerLabelOverrides, markerPositionOverrides, deletedMarkersByMap, storyEditsForMap]);
  const allMapMarkers = useMemo(() => [...mapMarkers, ...userQuestPins, ...storyMapMarkers], [mapMarkers, userQuestPins, storyMapMarkers]);
  useEffect(() => {
    const freshMarkers = allMapMarkers.filter((marker) => !defaultAppliedMarkerIds.current.has(`${selectedName}:${marker.id}`));
    if (!freshMarkers.length) return;
    freshMarkers.forEach((marker) => defaultAppliedMarkerIds.current.add(`${selectedName}:${marker.id}`));
    setHiddenMarkers((current) => {
      const next = new Set(current);
      for (const marker of freshMarkers) {
        const visible = visibleCategoriesForMap.includes(marker.category) || (marker.category.startsWith("lootContainer:") && visibleCategoriesForMap.includes("lootContainers"));
        if (visible) next.delete(marker.id); else next.add(marker.id);
      }
      return next;
    });
  }, [allMapMarkers, visibleCategoriesForMap, selectedName]);
  const markerFloorFor = useMemo(() => (marker: MapMarker) => {
    if (!selectedMap) return undefined;
    const position = marker.position;
    if (position?.y == null) return selectedMap.floorLayers[0];
    return selectedMap.floorLayers.find((floor) => position.y! >= floor.minHeight && position.y! < floor.maxHeight) ?? selectedMap.floorLayers[0];
  }, [selectedMap]);
  const markersOnFloor = useMemo(() => activeFloor ? allMapMarkers.filter((marker) => markerFloorFor(marker)?.id === activeFloor.id) : allMapMarkers, [activeFloor, allMapMarkers, markerFloorFor]);
  const offFloorVisibleMarkers = useMemo(() => activeFloor ? allMapMarkers.filter((marker) => markerFloorFor(marker)?.id !== activeFloor.id && !hiddenMarkers.has(marker.id)) : [], [activeFloor, allMapMarkers, hiddenMarkers, markerFloorFor]);
  const mapMarkerCategories = useMemo(() => getMapMarkerCategories(allMapMarkers), [allMapMarkers]);
  const visibleMarkers = useMemo(() => [...new globalThis.Map(markersOnFloor.filter((marker) => !hiddenMarkers.has(marker.id)).map((marker) => [marker.groupId ?? marker.id, marker])).values()], [markersOnFloor, hiddenMarkers]);
  const activeMapQuests = useMemo(() => questPayload?.quests.filter((quest) => activeQuests.has(quest.id) && !completedQuests.has(quest.id) && !!selectedMap && questMatchesMap(quest, selectedMap)) ?? [], [questPayload, activeQuests, completedQuests, selectedMap]);
  const focusedQuest = activeMapQuests.find((quest) => quest.id === focusedQuestId) ?? null;
  const focusedCategories = useMemo(() => focusedQuest ? questReferenceCategories(focusedQuest) : new Set<MarkerCategoryId>(), [focusedQuest]);
  const focusedKeywords = useMemo(() => focusedQuest ? questMarkerKeywords(focusedQuest) : [], [focusedQuest]);
  const questReferenceMarkers = useMemo(() => focusedQuest ? markersOnFloor.filter((marker) => marker.questId === focusedQuest.id || marker.questId == null && questMarkerCategoryMatches(marker.category, focusedCategories) && markerMatchesQuest(marker, focusedKeywords)) : [], [focusedQuest, markersOnFloor, focusedCategories, focusedKeywords]);
  const offFloorQuestMarkers = useMemo(() => focusedQuest ? allMapMarkers.filter((marker) => markerFloorFor(marker)?.id !== activeFloor?.id && (marker.questId === focusedQuest.id || marker.category === "userQuest" && marker.questId == null && !hiddenMarkers.has(marker.id) || marker.questId == null && questMarkerCategoryMatches(marker.category, focusedCategories) && markerMatchesQuest(marker, focusedKeywords))) : [], [focusedQuest, allMapMarkers, markerFloorFor, activeFloor, hiddenMarkers, focusedCategories, focusedKeywords]);
  const questReferenceIds = useMemo(() => new Set(questReferenceMarkers.map((marker) => marker.id)), [questReferenceMarkers]);
  const mapLayerMarkers = useMemo(() => focusedQuest
    ? [...new globalThis.Map([...questReferenceMarkers, ...markersOnFloor.filter((marker) => marker.category === "userQuest" && marker.questId == null && !hiddenMarkers.has(marker.id))].map((marker) => [marker.groupId ?? marker.id, marker])).values(), ...offFloorQuestMarkers]
    : [...visibleMarkers, ...offFloorVisibleMarkers], [focusedQuest, questReferenceMarkers, markersOnFloor, hiddenMarkers, offFloorQuestMarkers, visibleMarkers, offFloorVisibleMarkers]);
  const mapMarkerElements = useMemo(() => mapLayerMarkers.map((marker) => {
    const markerFloor = markerFloorFor(marker);
    const isOffFloor = !!markerFloor && markerFloor.id !== activeFloor?.id;
    if (!marker.position || !selectedMap) return null;
    const point = projectMapMarker(marker.position, markerFloor?.bounds ?? activeFloor?.bounds ?? selectedMap!.bounds, selectedMap!.coordinateRotation, mapCoordinateTransform);
    const category = mapMarkerCategories.find((item) => item.id === marker.category);
    if (!marker.position || !point || !category) return null;
    return (
      <button
        key={marker.id}
        type="button"
        className={`map-marker marker-${marker.category}${selectedMarker?.id === marker.id ? " selected" : ""}${questReferenceIds.has(marker.id) ? " quest-related" : ""}${isOffFloor ? " off-floor-marker" : ""}`}
        style={{ left: `${point.left}%`, top: `${point.top}%` }}
        title={marker.label}
        aria-label={marker.label}
        onClick={(event) => { event.stopPropagation(); if (isOffFloor && markerFloor) setSelectedFloorId(markerFloor.id); setSelectedMarker(marker); setMarkerNameDraft(marker.label); setMarkerCategoryDraft(marker.category); setMarkerXDraft(String(marker.position?.x ?? "")); setMarkerYDraft(marker.position?.y == null ? "" : String(marker.position.y)); setMarkerZDraft(String(marker.position?.z ?? "")); }}
        onDoubleClick={(event) => { event.preventDefault(); event.stopPropagation(); setSelectedMarker(marker); setMarkerNameDraft(marker.label); setMarkerCategoryDraft(marker.category); setMarkerXDraft(String(marker.position?.x ?? "")); setMarkerYDraft(marker.position?.y == null ? "" : String(marker.position.y)); setMarkerZDraft(String(marker.position?.z ?? "")); }}
        onContextMenu={(event) => { event.preventDefault(); event.stopPropagation(); if (isOffFloor && markerFloor) setSelectedFloorId(markerFloor.id); setSelectedMarker(marker); setMarkerNameDraft(marker.label); setMarkerCategoryDraft(marker.category); setMarkerXDraft(String(marker.position?.x ?? "")); setMarkerYDraft(marker.position?.y == null ? "" : String(marker.position.y)); setMarkerZDraft(String(marker.position?.z ?? "")); }}
      >
        {category.symbol}
      </button>
    );
  }), [mapLayerMarkers, markerFloorFor, activeFloor, selectedMap, mapCoordinateTransform, mapMarkerCategories, selectedMarker?.id, questReferenceIds]);

  useEffect(() => {
    setHiddenMarkers(new Set(allMapMarkers.map((marker) => marker.id)));
    setSelectedMarker(null);
    setFocusedQuestId(null);
    setIsAddingUserQuestPin(false);
    setSelectedFloorId("");
    setMarkerSearch("");
    setMapZoom(1);
    setMapPan({ x: 0, y: 0 });
  }, [selectedName]);

  const clampMapPan = (x: number, y: number, zoom: number, width: number, height: number) => {
    const clampAxis = (offset: number, viewportSize: number, frameStart: number, frameSize: number) => {
      const scaledSize = frameSize * zoom;
      const edgeA = -frameStart;
      const edgeB = viewportSize - frameStart - scaledSize;
      return Math.min(Math.max(edgeA, edgeB), Math.max(Math.min(edgeA, edgeB), offset));
    };
    return {
      x: clampAxis(x, width, mapFrame.left, mapFrame.width),
      y: clampAxis(y, height, mapFrame.top, mapFrame.height),
    };
  };
  const zoomMapAt = (requestedZoom: number, anchorX: number, anchorY: number, width: number, height: number) => {
    const nextZoom = Math.min(5, Math.max(1, requestedZoom));
    setMapPan((current) => clampMapPan(
      anchorX - mapFrame.left - (anchorX - mapFrame.left - current.x) * nextZoom / mapZoom,
      anchorY - mapFrame.top - (anchorY - mapFrame.top - current.y) * nextZoom / mapZoom,
      nextZoom,
      width,
      height,
    ));
    setMapZoom(nextZoom);
  };
  const zoomMapBy = (factor: number) => {
    const rect = mapCanvasRef.current?.getBoundingClientRect();
    if (rect) zoomMapAt(mapZoom * factor, rect.width / 2, rect.height / 2, rect.width, rect.height);
  };
  useEffect(() => {
    const canvas = mapCanvasRef.current;
    if (!canvas) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      zoomMapAt(mapZoom * (event.deltaY < 0 ? 1.15 : 1 / 1.15), event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
    };
    canvas.addEventListener("wheel", handleWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", handleWheel);
  }, [mapZoom, selectedMap, mapFrame]);
  const mapPercentAt = (clientX: number, clientY: number, rect: DOMRect) => ({
    x: ((clientX - rect.left - mapFrame.left - mapPan.x) / (mapFrame.width * mapZoom)) * 100,
    y: ((clientY - rect.top - mapFrame.top - mapPan.y) / (mapFrame.height * mapZoom)) * 100,
  });
  const handleMapPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.pointerType === "mouse" && event.button !== 0) || !event.isPrimary || (event.target as HTMLElement).closest(".map-marker, .map-zoom-controls")) return;
    event.preventDefault();
    mapPanStart.current = { pointerId: event.pointerId, clientX: event.clientX, clientY: event.clientY, panX: mapPan.x, panY: mapPan.y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handleMapPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = mapPanStart.current;
    if (!start || start.pointerId !== event.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    if (!start.moved && Math.hypot(dx, dy) < 3) return;
    start.moved = true;
    setIsMapPanning(true);
    const rect = event.currentTarget.getBoundingClientRect();
    setMapPan(clampMapPan(start.panX + dx, start.panY + dy, mapZoom, rect.width, rect.height));
  };
  const handleMapPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (mapPanStart.current?.pointerId !== event.pointerId) return;
    if (mapPanStart.current.moved) suppressMapClick.current = true;
    mapPanStart.current = null;
    setIsMapPanning(false);
  };

  const toggleCategory = (categoryId: MarkerCategoryId) => {
    const categoryMarkers = allMapMarkers.filter((marker) => marker.category === categoryId);
    setHiddenMarkers((current) => {
      const next = new Set(current);
      const allVisible = categoryMarkers.length > 0 && categoryMarkers.every((marker) => !current.has(marker.id));
      for (const marker of categoryMarkers) {
        if (allVisible) next.add(marker.id);
        else next.delete(marker.id);
      }
      return next;
    });
  };

  const toggleMarker = (markerId: string) => {
    setHiddenMarkers((current) => {
      const next = new Set(current);
      if (next.has(markerId)) next.delete(markerId);
      else next.add(markerId);
      return next;
    });
  };

  const addUserQuestPin = (position: MapPosition) => {
    if (!selectedName) return;
    const pin: MapMarker = {
      id: `user-quest:${crypto.randomUUID()}`,
      category: "userQuest",
      label: userQuestPinLabel.trim() || "퀘스트 목표",
      position,
    };
    setUserQuestPinsByMap((current) => {
      const next = { ...current, [selectedName]: [...(current[selectedName] ?? []), pin] };
      localStorage.setItem(USER_QUEST_PINS_KEY, JSON.stringify(next));
      return next;
    });
    setSelectedMarker(pin);
    setMarkerNameDraft(pin.label);
    setMarkerCategoryDraft(pin.category);
    setMarkerXDraft(String(position.x));
    setMarkerYDraft(position.y == null ? "" : String(position.y));
    setMarkerZDraft(String(position.z));
    setIsAddingUserQuestPin(false);
  };

  const removeUserQuestPin = (pinId: string) => {
    setUserQuestPinsByMap((current) => {
      const next = { ...current, [selectedName]: (current[selectedName] ?? []).filter((pin) => pin.id !== pinId) };
      localStorage.setItem(USER_QUEST_PINS_KEY, JSON.stringify(next));
      return next;
    });
    setSelectedMarker((current) => current?.id === pinId ? null : current);
  };

  const openMarkerEditor = (marker: MapMarker) => {
    setSelectedMarker(marker);
    setMarkerNameDraft(marker.label);
    setMarkerCategoryDraft(marker.category);
    setMarkerXDraft(String(marker.position?.x ?? ""));
    setMarkerYDraft(marker.position?.y == null ? "" : String(marker.position.y));
    setMarkerZDraft(String(marker.position?.z ?? ""));
  };

  const saveMarkerEdits = () => {
    if (!selectedName || !selectedMarker || !markerNameDraft.trim()) return;
    const marker = selectedMarker;
    const x = Number(markerXDraft);
    const z = Number(markerZDraft);
    const y = markerYDraft.trim() === "" ? undefined : Number(markerYDraft);
    if (!Number.isFinite(x) || !Number.isFinite(z) || (y !== undefined && !Number.isFinite(y))) return;
    const position: MapPosition = { x, z, ...(y === undefined ? {} : { y }) };
    if (marker.id.startsWith("user-quest:")) {
      setUserQuestPinsByMap((current) => {
        const next = { ...current, [selectedName]: (current[selectedName] ?? []).map((pin) => pin.id === marker.id ? { ...pin, label: markerNameDraft.trim(), category: markerCategoryDraft, position } : pin) };
        localStorage.setItem(USER_QUEST_PINS_KEY, JSON.stringify(next)); return next;
      });
    }
    const next = { ...markerLabelOverrides, [selectedName]: { ...(markerLabelOverrides[selectedName] ?? {}), [marker.id]: markerNameDraft.trim() } };
    setMarkerLabelOverrides(next); localStorage.setItem("fieldnote.mapMarkerLabels", JSON.stringify(next));
    const categoriesNext = { ...markerCategoryOverrides, [selectedName]: { ...(markerCategoryOverrides[selectedName] ?? {}), [marker.id]: markerCategoryDraft } };
    setMarkerCategoryOverrides(categoriesNext); localStorage.setItem("fieldnote.mapMarkerCategories", JSON.stringify(categoriesNext));
    const positionsNext = { ...markerPositionOverrides, [selectedName]: { ...(markerPositionOverrides[selectedName] ?? {}), [marker.id]: position } };
    setMarkerPositionOverrides(positionsNext); localStorage.setItem("fieldnote.mapMarkerPositions", JSON.stringify(positionsNext));
    setSelectedMarker({ ...marker, label: markerNameDraft.trim(), category: markerCategoryDraft, position });
  };
  const deleteSelectedMarker = () => {
    if (!selectedName || !selectedMarker || selectedMarker.id.startsWith("quest:")) return;
    if (selectedMarker.id.startsWith("user-quest:")) removeUserQuestPin(selectedMarker.id);
    else {
      const next = { ...deletedMarkersByMap, [selectedName]: [...new Set([...(deletedMarkersByMap[selectedName] ?? []), selectedMarker.id])] };
      setDeletedMarkersByMap(next); localStorage.setItem("fieldnote.deletedMapMarkers", JSON.stringify(next));
    }
    setSelectedMarker(null);
  };

  return (
    <div className="page-content maps-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> RAID PLANNER</div>
          <h1>다음 레이드 <em>맵 선택</em></h1>
          <p>Tarkov.dev에서 맵 정보와 출구 데이터를 불러옵니다.</p>
        </div>
        <span className={`map-source ${source}`}><i /> {source === "live" ? "TARKOV.DEV LIVE" : "SAVED DATA"}</span>
      </div>

      <section className="map-toolbar">
        <div className="map-select-label"><MapPin size={16} /><div><span className="eyebrow">LOCATION</span><strong>레이드 지역</strong></div></div>
        <select aria-label="레이드 맵 선택" value={selectedName} onChange={(event) => setSelectedName(event.target.value)} disabled={loading || maps.length === 0}>
          {maps.map((map) => <option key={map.id} value={map.normalizedName}>{map.displayName}</option>)}
        </select>
        {selectedMap && selectedMap.floorLayers.length > 1 && <div className="map-floor-switcher" aria-label="지도 층 선택">{selectedMap.floorLayers.map((floor) => <button type="button" key={floor.id} className={(activeFloor?.id === floor.id ? "active" : "")} aria-pressed={activeFloor?.id === floor.id} onClick={() => setSelectedFloorId(floor.id)}>{floor.name}</button>)}</div>}
        {selectedMap && <span className="map-raid-length"><Clock3 size={14} /> {selectedMap.raidDuration ?? "—"}분 레이드</span>}
      </section>

      <div className="map-screenshot-status" role="status">{screenshotStatus || screenshotShortcutStatus || "설정한 스크린샷 키를 누르면 새 좌표를 표시합니다."}</div>

      {error && <div className="map-notice" role="status">{error}</div>}
      {loading ? <div className="map-loading">Tarkov.dev 맵 데이터를 불러오는 중...</div> : selectedMap ? (
        <section className="map-layout">
          <div className="map-image-panel">
            <div className="map-image-heading"><span>TACTICAL OVERVIEW</span><b>{selectedMap.displayName}</b></div>
            <div ref={mapCanvasRef} className={`map-canvas${isAddingUserQuestPin ? " adding-quest-pin" : ""}${isMapPanning ? " panning" : ""}`} onPointerDown={handleMapPointerDown} onPointerMove={handleMapPointerMove} onPointerUp={handleMapPointerUp} onPointerCancel={handleMapPointerUp} onClick={(event) => {
              if (suppressMapClick.current) { suppressMapClick.current = false; return; }
              if (!isAddingUserQuestPin || (event.target as HTMLElement).closest(".map-marker")) return;
              const rect = event.currentTarget.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              const percent = mapPercentAt(event.clientX, event.clientY, rect);
              if (percent.x < 0 || percent.x > 100 || percent.y < 0 || percent.y > 100) return;
              const position = unprojectMapPosition(percent.x, percent.y, activeFloor?.bounds ?? selectedMap.bounds, selectedMap.coordinateRotation, mapCoordinateTransform);
              const minHeight = activeFloor?.minHeight ?? Number.NEGATIVE_INFINITY;
              const maxHeight = activeFloor?.maxHeight ?? Number.POSITIVE_INFINITY;
              const y = 0 < minHeight ? minHeight + 0.01 : 0 >= maxHeight ? maxHeight - 0.01 : 0;
              addUserQuestPin({ ...position, y });
            }} onMouseMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              const percent = mapPercentAt(event.clientX, event.clientY, rect);
              if (percent.x < 0 || percent.x > 100 || percent.y < 0 || percent.y > 100) { if (mapCursorCoordinatesRef.current) mapCursorCoordinatesRef.current.hidden = true; return; }
               const position = unprojectMapPosition(
                percent.x,
                percent.y,
                activeFloor?.bounds ?? selectedMap.bounds,
                selectedMap.coordinateRotation,
                mapCoordinateTransform,
               );
               const coordinates = mapCursorCoordinatesRef.current;
               if (coordinates) {
                 coordinates.textContent = `X ${position.x.toFixed(2)} · Z ${position.z.toFixed(2)}`;
                 coordinates.hidden = false;
               }
             }} onMouseLeave={() => { if (mapCursorCoordinatesRef.current) mapCursorCoordinatesRef.current.hidden = true; }}>
              <div className="map-view-transform" style={{ left: mapFrame.left, top: mapFrame.top, width: mapFrame.width, height: mapFrame.height, transform: `scale(${mapZoom}) translate(${mapPan.x / mapZoom}px, ${mapPan.y / mapZoom}px)` }}>
              {showingUpperFloor && groundFloor && (groundTileLayout ? <div className="map-tile-layer map-ground-floor" aria-hidden="true" style={{ zIndex: 0 }}>{groundTileLayout.tiles.map((tile) => <img key={tile.key} className="map-tile-image" src={tile.src} alt="" loading="lazy" draggable={false} onError={(event) => { event.currentTarget.style.display = "none"; }} style={{ left: `${tile.left}%`, top: `${tile.top}%`, width: `${tile.width}%`, height: `${tile.height}%` }} />)}</div> : <img className="map-ground-floor" src={groundFloor.imagePath} alt="" aria-hidden="true" draggable={false} style={{ zIndex: 0 }} />)}
              {tileLayout ? <div className="map-tile-layer map-selected-floor" aria-label={`${selectedMap.displayName} ${activeFloor?.name ?? ""} 지도`} style={{ zIndex: 2 }}>{tileLayout.tiles.map((tile) => <img key={tile.key} className="map-tile-image" src={tile.src} alt="" loading="lazy" draggable={false} onError={(event) => { event.currentTarget.style.display = "none"; }} style={{ left: `${tile.left}%`, top: `${tile.top}%`, width: `${tile.width}%`, height: `${tile.height}%` }} />)}</div> : <img className="map-selected-floor" src={activeFloor?.imagePath ?? selectedMap.imagePath} alt={`${selectedMap.displayName} ${activeFloor?.name ?? ""} 지도`} draggable={false} style={{ zIndex: 2 }} />}
              {playerScreenshot && (() => {
                const playerPoint = projectMapMarker({ x: playerScreenshot.x, y: playerScreenshot.y, z: playerScreenshot.z }, activeFloor?.bounds ?? selectedMap.bounds, selectedMap.coordinateRotation, mapCoordinateTransform);
                const directionPoint = projectMapMarker({ x: playerScreenshot.x + Math.sin(playerScreenshot.yaw * Math.PI / 180) * 10, y: playerScreenshot.y, z: playerScreenshot.z + Math.cos(playerScreenshot.yaw * Math.PI / 180) * 10 }, activeFloor?.bounds ?? selectedMap.bounds, selectedMap.coordinateRotation, mapCoordinateTransform);
                if (!playerPoint || !directionPoint) return null;
                const direction = Math.atan2(directionPoint.left - playerPoint.left, playerPoint.top - directionPoint.top) * 180 / Math.PI;
                return <div className="map-player-marker" style={{ left: `${playerPoint.left}%`, top: `${Math.max(0, playerPoint.top - 5)}%` }} title={`스크린샷 위치 · X ${playerScreenshot.x.toFixed(2)} Y ${playerScreenshot.y.toFixed(2)} Z ${playerScreenshot.z.toFixed(2)}`}><i style={{ transform: `translate(-50%, -50%) rotate(${direction}deg)` }} /><span>YOU</span></div>;
              })()}
              <div className="map-marker-layer" aria-label={`${selectedMap.displayName} 마커`}>
                {mapMarkerElements}
              </div>
              </div>
              <output ref={mapCursorCoordinatesRef} className="map-cursor-coordinates" aria-label="마우스 위치 좌표" hidden />
              <div className="map-zoom-controls" aria-label="지도 확대 축소" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
                <button type="button" aria-label="지도 확대" onClick={() => zoomMapBy(1.25)}>+</button>
                <button type="button" aria-label="지도 축소" disabled={mapZoom <= 1} onClick={() => zoomMapBy(0.8)}>−</button>
                <button type="button" aria-label="확대 초기화" onClick={() => { setMapZoom(1); setMapPan({ x: 0, y: 0 }); }}>1:1</button>
              </div>
            </div>
            <span className="map-image-credit">Map data: Tarkov.dev · Map image: {selectedMap.imageAuthor ?? "Tarkov.dev contributors"}</span>
          </div>
          <aside className="map-details panel">
            <div className="panel-heading"><div><span className="eyebrow">DEPLOYMENT BRIEF</span><h3>{selectedMap.displayName}</h3></div><Map size={18} className="panel-icon" /></div>
            <div className="map-stat"><span>참가 인원</span><b>{selectedMap.players ?? "정보 없음"}</b></div>
            <div className="map-stat"><span>레이드 시간</span><b>{selectedMap.raidDuration ? `${selectedMap.raidDuration}분` : "정보 없음"}</b></div>
            <section className="map-active-quests"><div className="marker-controls-heading"><div><span className="eyebrow">CURRENT QUESTS</span><strong>진행 중 퀘스트</strong></div><span>{activeMapQuests.length}</span></div>{activeMapQuests.length ? activeMapQuests.map((quest) => <button type="button" key={quest.id} className={`map-active-quest ${focusedQuestId === quest.id ? "selected" : ""}`} onClick={() => setFocusedQuestId((current) => current === quest.id ? null : quest.id)}><strong>{getQuestTitle(quest)}</strong><small>{questObjectives(quest).map((objective) => objective.text).join(" · ")}</small></button>) : <p className="field-hint">이 지도에 배정된 미완료 퀘스트가 없습니다.</p>}{focusedQuest && <p className="map-quest-marker-note">{questReferenceMarkers.length ? `선택한 퀘스트 목표와 이름이 맞는 마커 ${questReferenceMarkers.length}개를 강조합니다.` : "선택한 퀘스트 목표와 직접 일치하는 지점 마커를 찾지 못했습니다."}</p>}</section>
            <div className="map-marker-controls">
              <div className="marker-controls-heading">
                <div><span className="eyebrow">MAP MARKERS</span><strong>마커 표시</strong></div>
                <span>{new Set(mapLayerMarkers.map((marker) => marker.groupId ?? marker.id)).size}/{new Set(allMapMarkers.map((marker) => marker.groupId ?? marker.id)).size}</span>
              </div>
              <div className="marker-global-actions">
                <button type="button" onClick={() => setHiddenMarkers(new Set())}><Eye size={13} /> 전체 표시</button>
                <button type="button" onClick={() => setHiddenMarkers(new Set(allMapMarkers.map((marker) => marker.id)))}><EyeOff size={13} /> 전체 숨기기</button>
                <button type="button" className={isAddingUserQuestPin ? "active" : ""} onClick={() => setIsAddingUserQuestPin((current) => !current)}><MapPin size={13} /> {isAddingUserQuestPin ? "배치 취소" : "사용자 마커 추가"}</button>
              </div>
              {isAddingUserQuestPin && <div className="user-quest-pin-tools"><input aria-label="새 마커 이름" value={userQuestPinLabel} onChange={(event) => setUserQuestPinLabel(event.target.value)} /><small>이름을 입력한 뒤 지도에서 위치를 클릭하세요.</small></div>}
              <label className="marker-search"><Search size={13} /><input value={markerSearch} onChange={(event) => setMarkerSearch(event.target.value)} placeholder="마커 이름 검색" /></label>
              <div className="marker-category-list">
                {mapMarkerCategories.map((category) => {
                  const markers = allMapMarkers.filter((marker) => marker.category === category.id);
                  const shown = markers.filter((marker) => !hiddenMarkers.has(marker.id)).length;
                  const allVisible = markers.length > 0 && shown === markers.length;
                  const expanded = expandedCategories.has(category.id);
                  const search = markerSearch.toLocaleLowerCase();
                  const questMarkerGroups = new globalThis.Map<string, MapMarker[]>();
                  if (category.id === "userQuest") for (const marker of markers) {
                    const questId = /^quest:(\d+):/.exec(marker.id)?.[1];
                    const groupKey = questId ? `id:${questId}` : marker.id.startsWith("quest:unlinked:") ? `title:${marker.questTitle ?? marker.id}` : null;
                    if (!groupKey) continue;
                    questMarkerGroups.set(groupKey, [...(questMarkerGroups.get(groupKey) ?? []), marker]);
                  }
                  const questMarkerCount = markers.filter((marker) => marker.id.startsWith("quest:")).length;
                  const filteredQuestGroups = [...questMarkerGroups.entries()].filter(([groupKey, groupedMarkers]) => {
                    const questId = groupKey.startsWith("id:") ? Number(groupKey.slice(3)) : null;
                    const quest = questId == null ? undefined : questPayload?.quests.find((item) => item.id === questId);
                    const title = quest ? getQuestTitle(quest) : groupedMarkers[0]?.questTitle ?? "퀘스트";
                    return title.toLocaleLowerCase().includes(search) || groupedMarkers.some((marker) => marker.label.toLocaleLowerCase().includes(search));
                  });
                  const filtered = markers.filter((marker) => !marker.id.startsWith("quest:") && marker.label.toLocaleLowerCase().includes(search));
                  return (
                    <section className={`marker-category ${allVisible ? "" : "category-hidden"}`} key={category.id}>
                      <div className="marker-category-heading">
                        <label>
                          <input type="checkbox" checked={allVisible} disabled={markers.length === 0} onChange={() => toggleCategory(category.id)} />
                          <i className={`marker-key marker-${category.id}`}>{category.symbol}</i>
                          <span>{category.label}</span>
                          <small>{category.id === "userQuest" ? `${questMarkerGroups.size}개 퀘스트 · ${questMarkerCount}개 마커` : `${shown}/${markers.length}`}</small>
                        </label>
                        <button type="button" aria-label={`${category.label} 마커 목록 ${expanded ? "접기" : "펼치기"}`} onClick={() => setExpandedCategories((current) => {
                          const next = new Set(current);
                          if (next.has(category.id)) next.delete(category.id);
                          else next.add(category.id);
                          return next;
                        })}>{expanded ? "−" : "+"}</button>
                      </div>
                      {expanded && <div className="marker-item-list">
                        {category.id === "userQuest" && filteredQuestGroups.map(([groupKey, groupedMarkers]) => {
                          const questId = groupKey.startsWith("id:") ? Number(groupKey.slice(3)) : null;
                          const quest = questId == null ? undefined : questPayload?.quests.find((item) => item.id === questId);
                          const title = quest ? getQuestTitle(quest) : groupedMarkers[0]?.questTitle ?? "퀘스트";
                          const groupExpanded = expandedQuestMarkerGroups.has(groupKey);
                          const groupVisible = groupedMarkers.every((marker) => !hiddenMarkers.has(marker.id));
                          return <div className="quest-marker-group" key={groupKey}><div className="quest-marker-group-heading"><label className="quest-marker-group-check" title="이 퀘스트 마커 전체 표시"><input type="checkbox" checked={groupVisible} onChange={() => setHiddenMarkers((current) => { const next = new Set(current); for (const marker of groupedMarkers) { if (groupVisible) next.add(marker.id); else next.delete(marker.id); } return next; })} /></label>{quest ? <button type="button" className="quest-marker-title-link" title={`${title} 퀘스트 상세 보기`} onClick={() => window.dispatchEvent(new CustomEvent("fieldnote-open-quest", { detail: quest.id }))}><span>{title}</span></button> : <span className="quest-marker-title-link quest-marker-title-unavailable" title="앱에 퀘스트 상세 데이터가 없습니다.">{title}</span>}<small className="quest-marker-group-count">{groupedMarkers.filter((marker) => !hiddenMarkers.has(marker.id)).length}/{groupedMarkers.length}</small><button type="button" className="quest-marker-group-expand" aria-label={`${title} 마커 목록 ${groupExpanded ? "접기" : "펼치기"}`} aria-expanded={groupExpanded} onClick={() => setExpandedQuestMarkerGroups((current) => { const next = new Set(current); if (next.has(groupKey)) next.delete(groupKey); else next.add(groupKey); return next; })}>{groupExpanded ? "−" : "+"}</button></div>{groupExpanded && groupedMarkers.map((marker) => <div className="marker-item-row quest-marker-child" key={marker.id}><label className={hiddenMarkers.has(marker.id) ? "marker-item disabled" : "marker-item"}><input type="checkbox" checked={!hiddenMarkers.has(marker.id)} onChange={() => toggleMarker(marker.id)} /><span title={marker.label}>{marker.label.replace(`${title} · `, "")}{!marker.position && <small className="marker-no-position"> · 위치 미지정</small>}</span></label><button type="button" className="marker-item-edit" aria-label={`${marker.label} 정보 수정`} title="마커 정보 수정" onClick={() => openMarkerEditor(marker)}><Crosshair size={12} /></button></div>)}</div>;
                        })}
                        {filtered.length || filteredQuestGroups.length ? filtered.map((marker) => <div className="marker-item-row" key={marker.id}><label className={hiddenMarkers.has(marker.id) ? "marker-item disabled" : "marker-item"}>
                          <input type="checkbox" checked={!hiddenMarkers.has(marker.id)} onChange={() => toggleMarker(marker.id)} />
                          <span title={marker.label}>{marker.label}{!marker.position && <small className="marker-no-position"> · 위치 미지정</small>}</span>
                        </label><button type="button" className="marker-item-edit" aria-label={`${marker.label} 정보 수정`} title="마커 정보 수정" onClick={() => openMarkerEditor(marker)}><Crosshair size={12} /></button>{marker.category === "userQuest" && marker.id.startsWith("user-quest:") && <button type="button" className="marker-item-delete" aria-label={`${marker.label} 삭제`} onClick={() => removeUserQuestPin(marker.id)}>×</button>}</div>) : <p className="marker-empty">검색 결과가 없습니다.</p>}
                      </div>}
                    </section>
                  );
                })}
              </div>
            </div>
          </aside>
        </section>
      ) : <div className="map-loading">표시할 수 있는 맵 데이터가 없습니다.</div>}
      {selectedMarker && <div className="map-marker-dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedMarker(null); }}><section className="map-marker-dialog" role="dialog" aria-modal="true" aria-labelledby="map-marker-dialog-title"><header><div><span className="eyebrow">MAP MARKER</span><h2 id="map-marker-dialog-title">마커 정보 수정</h2></div><button type="button" className="map-marker-dialog-close" aria-label="닫기" onClick={() => setSelectedMarker(null)}><X size={18} /></button></header><label>마커 이름<input autoFocus value={markerNameDraft} onChange={(event) => setMarkerNameDraft(event.target.value)} /></label><label>카테고리<select value={markerCategoryDraft} onChange={(event) => setMarkerCategoryDraft(event.target.value as MarkerCategoryId)}>{[...markerCategories, ...mapMarkerCategories.filter((category) => category.id.startsWith("lootContainer:"))].map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}</select></label><fieldset className="map-marker-position-editor"><legend>지도 좌표 · 게임 월드 기준</legend><label>X<input type="number" step="0.01" value={markerXDraft} onChange={(event) => setMarkerXDraft(event.target.value)} /></label><label>Y / 높이<input type="number" step="0.01" value={markerYDraft} onChange={(event) => setMarkerYDraft(event.target.value)} placeholder="비워두면 기본 층" /></label><label>Z<input type="number" step="0.01" value={markerZDraft} onChange={(event) => setMarkerZDraft(event.target.value)} /></label></fieldset><div className="map-marker-dialog-preview"><i className={`marker-key marker-${markerCategoryDraft}`}>{mapMarkerCategories.find((category) => category.id === markerCategoryDraft)?.symbol ?? markerCategories.find((category) => category.id === markerCategoryDraft)?.symbol ?? "C"}</i><span>저장하면 지도 좌표와 마커 목록에 반영됩니다. 기존 좌표가 없으면 X와 Z를 입력해 위치를 지정하세요.</span></div><footer>{!selectedMarker.id.startsWith("quest:") && !selectedMarker.id.startsWith("user-quest:") && <button type="button" className="danger" onClick={deleteSelectedMarker}>마커 삭제</button>}<div><button type="button" onClick={() => setSelectedMarker(null)}>취소</button><button type="button" className="primary" onClick={saveMarkerEdits} disabled={!markerNameDraft.trim() || !Number.isFinite(Number(markerXDraft)) || !Number.isFinite(Number(markerZDraft)) || (markerYDraft.trim() !== "" && !Number.isFinite(Number(markerYDraft)))}>저장</button></div></footer></section></div>}
    </div>
  );
}

const questTraders = ["Prapor", "Therapist", "Fence", "Skier", "Peacekeeper", "Mechanic", "Ragman", "Jaeger", "Lightkeeper", "Ref", "BTR Driver"];
const questUnlockStations: [string, string][] = [["air-filtering-unit", "\uACF5\uAE30 \uC815\uD654 \uC7A5\uCE58"], ["bitcoin-farm", "\uBE44\uD2B8\uCF54\uC778 \uCC44\uAD74\uC7A5"], ["booze-generator", "\uC8FC\uB958 \uC0DD\uC0B0\uAE30"], ["cultist-circle", "\uCEF4\uD2F0\uC2A4\uD2B8 \uC11C\uD074"], ["defective-wall", "\uC190\uC0C1\uB41C \uBCBD"], ["gear-rack", "\uC7A5\uBE44 \uAC70\uCE58\uB300"], ["rest-space", "\uD734\uAC8C \uACF5\uAC04"], ["scav-case", "\uC2A4\uCE90\uBE0C \uCF00\uC774\uC2A4"], ["stash", "\uCC3D\uACE0"], ["weapon-rack", "\uBB34\uAE30 \uAC70\uCE58\uB300"], ["generator", "\uBC1C\uC804\uAE30"], ["gym", "\uC6B4\uB3D9\uC2E4"], ["hall-of-fame", "\uBA85\uC608\uC758 \uC804\uB2F9"], ["heating", "\uB09C\uBC29"], ["intelligence-center", "\uC815\uBCF4 \uC13C\uD130"], ["lavatory", "\uD654\uC7A5\uC2E4"], ["library", "\uB3C4\uC11C\uAD00"], ["medstation", "\uC758\uB8CC\uC2E4"], ["nutrition-unit", "\uC601\uC591 \uACF5\uAE09\uC2E4"], ["security", "\uBCF4\uC548"], ["shooting-range", "\uC0AC\uACA9\uC7A5"], ["solar-power", "\uD0DC\uC591\uAD11 \uBC1C\uC804"], ["vents", "\uD658\uAE30\uAD6C"], ["water-collector", "\uC815\uC218\uAE30"], ["workbench", "\uC791\uC5C5\uB300"]];

function getQuestTrader(quest: QuestRecord) {
  if (quest.customAccess?.enabled) return quest.customAccess.trader || quest.trader;
  if (quest.wikiTrader || quest.trader) return quest.wikiTrader || quest.trader;
  const text = quest.content.toLowerCase();
  return questTraders.find((trader) => text.includes(trader.toLowerCase())) ?? "Other";
}
function getQuestTitle(quest: QuestRecord) {
  return normalizeKoreanSpacing(quest.titleKo?.trim() || quest.title);
}
function normalizeKoreanSpacing(text: string) {
  return text.replace(/(?<=[\uAC00-\uD7A3])\s+(?:\uC740|\uB294|\uC774|\uAC00|\uC744|\uB97C|\uC640|\uACFC|\uB3C4|\uB9CC|\uC758|\uC5D0\uC11C|\uC5D0\uAC8C|\uD55C\uD14C|\uC73C\uB85C|\uC5D0|\uB85C|\uAE4C\uC9C0|\uBD80\uD130|\uBCF4\uB2E4)(?=[\uAC00-\uD7A3])/g, (match) => match.trimStart());
}

const traderNamesKo: Record<string, string> = {
  Prapor: "프라퍼", Therapist: "테라피스트", Fence: "펜스", Skier: "스키어", Peacekeeper: "피스키퍼",
  Mechanic: "메카닉", Ragman: "래그맨", Jaeger: "예거", Lightkeeper: "등대지기", Ref: "레프", "BTR Driver": "BTR 운전기사",
};
const mapNamesKo: Record<string, string> = {
  Woods: "삼림", Customs: "세관", Factory: "공장", Shoreline: "해안선", Reserve: "리저브", Lighthouse: "등대",
  Interchange: "인터체인지", "Ground Zero": "그라운드 제로", "Streets of Tarkov": "타르코프 시내", "The Lab": "연구소", Lab: "연구소",
};
const toKoreanTrader = (name: string) => name.split(" or ").map((part) => traderNamesKo[part] ?? part).join(" 또는 ");
const toKoreanMap = (name: string) => name.split(", ").map((part) => mapNamesKo[part] ?? part).join(", ");

function getQuestSections(content: string) {
  return [...content.matchAll(/^==\s*(.*?)\s*==\s*$/gm)].map((match, index, matches) => ({
    title: match[1],
    text: content.slice(match.index! + match[0].length, matches[index + 1]?.index ?? content.length).trim(),
  })).filter(({ text }) => text.length > 0);
}
function getQuestFailureCondition(quest: QuestRecord) {
  if (quest.failureCondition !== undefined) return quest.failureCondition.trim();
  const sections = getQuestSections(quest.content);
  const explicit = sections.find((section) => /^(?:fail(?:ure)? conditions?)$/i.test(section.title));
  if (explicit) return explicit.text;
  const guide = sections.find((section) => section.title.toLowerCase() === "guide")?.text ?? "";
  return /\b(?:fail|failure|reset|restart|dying|death|disconnect|MIA|run through)\b/i.test(guide) ? guide : "";
}
function splitQuestRewardText(text: string) {
  const rewards: string[] = [];
  const dialogue: string[] = [];
  const rewardLine = /^(?:[+\-−]?\s*[\d,.]+\s*(?:exp\b|experience\b|roubles?\b|rubles?\b|rubl\b|₽|x\b|×)|[*•]\s*)|\b(?:exp|experience|roubles?|rubles?|rubl|rep(?:utation)?|unlock(?:s|ed)?|items?|weapons?|ammo|access)\b|₽|경험치|루블|평판|해금|아이템|무기|탄약|방탄|열쇠|장비|상인|레벨/i;
  for (const [paragraphIndex, paragraph] of text.trim().split(/\r?\n\s*\r?\n+/).entries()) {
    const lines = paragraph.split(/\r?\n/).map((line) => line.trim().replace(/^[*•]\s*/, "")).filter(Boolean);
    if (!lines.length) continue;
    if (paragraphIndex === 0 || lines.some((line) => rewardLine.test(line))) rewards.push(...lines);
    else dialogue.push(lines.join(" "));
  }
  return { rewards, dialogue: dialogue.join("\n\n") };
}
function getQuestPrerequisites(quest: QuestRecord) {
  return quest.wikiPrerequisites ?? quest.prerequisites;
}
function getQuestRequirements(quest: QuestRecord) {
  const source = quest.wikiRequirements ?? getQuestSections(quest.content).find((section) => section.title.toLowerCase() === "requirements")?.text ?? "";
  const modeAccess = quest.wikiPrerequisites === undefined ? questModeAccessDescription(quest) : "";
  return [source, modeAccess ? `모드별 요구조건: ${modeAccess}` : ""].filter(Boolean).join("\n");
}
function questModeAccessDescription(quest: QuestRecord) {
  const format = (mode: "pve" | "pvp") => {
    const variants = questAccessData.modes[mode][questWikiPage(quest)] ?? [];
    return [...new Set(variants.map((variant) => [
      variant.playerLevel > 0 ? `레벨 ${variant.playerLevel} 이상` : "",
      ...variant.traderRequirements.map((requirement) => requirement.type === "level"
        ? `${toKoreanTrader(requirement.trader)} LL${requirement.value} 이상`
        : `${toKoreanTrader(requirement.trader)} 평판 ${requirement.compare} ${requirement.value}`),
      ...variant.taskRequirements.map((requirement) => `${requirement.statuses.includes("active") ? "진행" : requirement.statuses.includes("failed") ? "실패" : "완료"}: ${requirement.title.replaceAll("-", " ")}`),
      ...variant.taskRequirements.map((requirement) => `${requirement.statuses.includes("active") ? "진행" : requirement.statuses.includes("failed") ? "실패" : "완료"}: ${requirement.title.replaceAll("-", " ")}`),
    ].filter(Boolean).join(" · ")))].filter(Boolean).join(" 또는 ");
  };
  const pve = format("pve");
  const pvp = format("pvp");
  if (pve && pve === pvp) return pve;
  return [pve ? `PvE ${pve}` : "", pvp ? `PvP ${pvp}` : ""].filter(Boolean).join(" / ");
}

function getQuestTraderReputationRewards(quest: QuestRecord) {
  const rewardText = getQuestSections(quest.content).find((section) => section.title.toLowerCase() === "rewards")?.text ?? "";
  return [...rewardText.matchAll(/^([A-Za-z][A-Za-z ]*?)\s+Rep\s+([+-]?[0-9]+(?:\.[0-9]+)?)\s*$/gim)]
    .map((match) => [match[1].trim(), Number(match[2])] as const);
}

const OBJECTIVE_PROGRESS_KEY = "fieldnote.questObjectiveProgress";
type ObjectiveState = Record<string, number[]>;
function inferObjectiveTotal(text: string) {
  const count = text.match(/(?:[\u00D7x]\s*(\d+)|times?\s+(\d+)|(\d+)\s*(?:items?|kills?|scavs?|pmcs?)|(\d+)\s*(?:\uAC1C|\uD68C|\uB9C8\uB9AC|\uACF3))/i);
  return Math.max(1, Number(count?.slice(1).find(Boolean) ?? 1));
}
function questObjectives(quest: QuestRecord, showOriginal = false) {
  const translated = quest.objectivesKo?.filter(Boolean) ?? [];
  const source = getQuestSections(quest.content).find((section) => section.title.toLowerCase() === "objectives")?.text ?? "";
  const sourceLines = source.split("\n").map((line) => line.replace(/^\s*[*#:-]+\s*/, "").trim()).filter(Boolean);
  const lines = showOriginal || !translated.length ? sourceLines : translated;
  const totals = questWikiPage(quest) === "bad_rep_evidence" ? [1, 1, 1, 1, 1] : [];
  return lines.map((rawText, index) => { const text = showOriginal ? rawText : normalizeKoreanSpacing(rawText); return { text, total: Math.max(1, quest.objectiveCounts?.[index] ?? totals[index] ?? inferObjectiveTotal(text)) }; });
}
function koreanQuestWikiSearchUrl(quest: QuestRecord) {
  const query = [quest.titleKo, quest.title].filter(Boolean).join(" ");
  return `https://escapefromtarkov.fandom.com/ko/wiki/Special:Search?query=${encodeURIComponent(query)}`;
}
function explicitTraderLevel(quest: QuestRecord) {
  const requirements = getQuestRequirements(quest);
  const match = `${getQuestPrerequisites(quest)}
${requirements}`.match(/(?:loyalty level|LL)\s*[-:]?\s*([1-4])/i);
  return match ? Number(match[1]) : null;
}
function prerequisiteGroups(raw: string, quests: QuestRecord[]) {
  const normalized = (value: string) => value.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
  const source = normalized(raw);
  if (!source || source === "seerequirements") return [];
  const candidates = quests.map((quest) => ({ quest, title: normalized(quest.title.replace(/\s+\(quest\)$/i, "")) })).filter((entry) => entry.title.length >= 4);
  const matches: { id: number; start: number; end: number }[] = [];
  let cursor = 0;
  while (cursor < source.length) {
    const found = candidates.filter(({ title }) => source.startsWith(title, cursor)).sort((a, b) => b.title.length - a.title.length)[0];
    if (found) {
      matches.push({ id: found.quest.id, start: cursor, end: cursor + found.title.length });
      cursor += found.title.length;
    } else cursor++;
  }
  if (!matches.length) return [];
  const groups: number[][] = [[matches[0].id]];
  for (let index = 1; index < matches.length; index++) {
    const previous = matches[index - 1];
    const current = matches[index];
    const connector = source.slice(previous.end, current.start);
    if (connector.includes("or")) groups[groups.length - 1].push(current.id);
    else groups.push([current.id]);
  }
  return groups;
}
type QuestListEntry = { type: "quest"; quest: QuestRecord } | { type: "chain"; id: string; title: string; quests: QuestRecord[] };
function groupRelatedQuestChains(quests: QuestRecord[], allQuests: QuestRecord[]): QuestListEntry[] {
  const visibleIds = new Set(quests.map((quest) => quest.id));
  const parent = new globalThis.Map(quests.map((quest) => [quest.id, quest.id] as [number, number]));
  const predecessors = new globalThis.Map<number, number[]>();
  const find = (id: number): number => {
    const current = parent.get(id) ?? id;
    if (current === id) return current;
    const root = find(current);
    parent.set(id, root);
    return root;
  };
  const connect = (before: number, after: number) => {
    if (!visibleIds.has(before) || !visibleIds.has(after) || before === after) return;
    parent.set(find(after), find(before));
    predecessors.set(after, [...(predecessors.get(after) ?? []), before]);
  };
  for (const quest of quests) {
    if (quest.manualQuestChainDisabled) continue;
    const groups = prerequisiteGroups(getQuestPrerequisites(quest), allQuests);
    if (groups.length === 1 && groups[0].length === 1 && !quests.find((entry) => entry.id === groups[0][0])?.manualQuestChainDisabled) connect(groups[0][0], quest.id);
  }

  const manualChains = new globalThis.Map<string, number[]>();
  for (const quest of quests) {
    const key = quest.manualQuestChain?.trim().toLocaleLowerCase();
    if (key) {
      const scopedKey = `${quest.manualQuestChainTrader ?? "*"}::${key}`;
      manualChains.set(scopedKey, [...(manualChains.get(scopedKey) ?? []), quest.id]);
    }
  }
  for (const members of manualChains.values()) {
    for (let index = 1; index < members.length; index++) connect(members[index - 1], members[index]);
  }

  const partGroups = new globalThis.Map<string, { id: number; part: number }[]>();
  for (const quest of quests) {
    if (quest.manualQuestChainDisabled) continue;
    const match = quest.title.match(/^(.*?)(?:\s*[-–—]\s*|\s+)Part\s*#?\s*(\d+)\s*$/i);
    if (!match) continue;
    const stem = match[1].toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
    partGroups.set(stem, [...(partGroups.get(stem) ?? []), { id: quest.id, part: Number(match[2]) }]);
  }
  for (const parts of partGroups.values()) {
    if (parts.length < 2) continue;
    parts.sort((a, b) => a.part - b.part);
    for (let index = 1; index < parts.length; index++) connect(parts[index - 1].id, parts[index].id);
  }

  const automaticComponents = new globalThis.Map<number, QuestRecord[]>();
  for (const quest of quests) automaticComponents.set(find(quest.id), [...(automaticComponents.get(find(quest.id)) ?? []), quest]);
  for (const [scopedKey, members] of manualChains) {
    const separator = scopedKey.indexOf("::");
    const scope = scopedKey.slice(0, separator);
    const key = scopedKey.slice(separator + 2);
    const matchingAutomaticChain = [...automaticComponents.values()].find((component) => component.length > 1 && component.some((member) => (scope === "*" || getQuestTrader(member) === scope) && getQuestTitle(member).trim().toLocaleLowerCase() === key));
    if (matchingAutomaticChain?.length) connect(members[0], matchingAutomaticChain[0].id);
  }

  const depthMemo = new globalThis.Map<number, number>();
  const depth = (id: number, visiting = new Set<number>()): number => {
    if (depthMemo.has(id)) return depthMemo.get(id)!;
    if (visiting.has(id)) return 0;
    const nextVisiting = new Set(visiting).add(id);
    const value = Math.max(-1, ...(predecessors.get(id) ?? []).map((before) => depth(before, nextVisiting))) + 1;
    depthMemo.set(id, value);
    return value;
  };
  const components = new globalThis.Map<number, QuestRecord[]>();
  for (const quest of quests) components.set(find(quest.id), [...(components.get(find(quest.id)) ?? []), quest]);
  const chainByQuest = new globalThis.Map<number, Extract<QuestListEntry, { type: "chain" }>>();
  for (const members of components.values()) {
    if (members.length < 2) continue;
    const ordered = [...members].sort((a, b) => depth(a.id) - depth(b.id) || quests.indexOf(a) - quests.indexOf(b));
    const manualTitle = ordered.find((quest) => quest.manualQuestChain?.trim())?.manualQuestChain?.trim();
    const chain: Extract<QuestListEntry, { type: "chain" }> = { type: "chain", id: ordered.map((quest) => quest.id).sort((a, b) => a - b).join("-"), title: manualTitle || getQuestTitle(ordered[ordered.length - 1]), quests: ordered };
    for (const quest of ordered) chainByQuest.set(quest.id, chain);
  }
  const entries: QuestListEntry[] = [];
  const addedChains = new Set<string>();
  for (const quest of quests) {
    const chain = chainByQuest.get(quest.id);
    if (!chain) entries.push({ type: "quest", quest });
    else if (!addedChains.has(chain.id)) { entries.push(chain); addedChains.add(chain.id); }
  }
  return entries;
}
function questConditionLabel(quest: QuestRecord, quests: QuestRecord[], mode: GameMode = "PVE") {
  if (quest.customAccess?.enabled) {
    const access = quest.customAccess;
    const traderConditions = access.traderRequirements?.length
      ? access.traderRequirements.map((entry) => `${toKoreanTrader(entry.trader)}${entry.loyaltyLevel > 0 ? ` LL${entry.loyaltyLevel}` : ""}${entry.minimumReputation != null ? ` 평판 ${entry.minimumReputation} 이상` : ""}`)
      : [access.loyaltyLevel > 0 ? `${toKoreanTrader(access.trader)} LL${access.loyaltyLevel}` : "", access.minimumReputation != null ? `${toKoreanTrader(access.trader)} 평판 ${access.minimumReputation} 이상` : ""];
    const conditions = [
      access.trader ? toKoreanTrader(access.trader) : "상인 미지정",
      access.playerLevel > 0 ? `레벨 ${access.playerLevel} 이상` : "",
      ...traderConditions,
      access.prerequisiteQuestCount > 0 ? `선행 퀘스트 ${access.prerequisiteQuestCount}개 완료` : "",
    ].filter(Boolean);
    return conditions.join(" · ") || "선행 조건 없음";
  }
  const prerequisite = getQuestPrerequisites(quest);
  const groups = prerequisiteGroups(prerequisite, quests);
  const requirements = getQuestRequirements(quest).trim();
  const previousQuests = groups.map((group) => group.map((id) => quests.find((item) => item.id === id)?.titleKo?.trim() || quests.find((item) => item.id === id)?.title || "").filter(Boolean).join(" 또는 ")).join(" + ");
  const modeKey = mode === "PVE" ? "pve" : "pvp";
  const accessVariants = questAccessData.modes[modeKey][questWikiPage(quest)] ?? [];
  const accessConditions = accessVariants.filter((variant) => variant.enforceRequirements).flatMap((variant) => [
    ...variant.traderRequirements.map((condition) => `${toKoreanTrader(condition.trader)} LL${condition.value}`),
    ...variant.taskRequirements.map((condition) => {
      const parent = quests.find((item) => questPageKey(questWikiPage(item)) === questPageKey(condition.page))
        ?? quests.find((item) => questPageKey(item.title) === questPageKey(condition.title));
      return `${condition.statuses.includes("complete") ? "완료" : "조건"}: ${parent ? getQuestTitle(parent) : condition.title}`;
    }),
    ...(variant.taskRequirementGroups ?? []).map((group) => group.map((condition) => {
      const parent = quests.find((item) => questPageKey(questWikiPage(item)) === questPageKey(condition.page))
        ?? quests.find((item) => questPageKey(item.title) === questPageKey(condition.title));
      return parent ? getQuestTitle(parent) : condition.title;
    }).join(" 또는 ") + " 완료"),
    ...(variant.taskCountRequirements ?? []).map((condition) => `${toKoreanTrader(condition.trader)} LL${condition.level} 그룹 퀘스트 ${condition.count}개 완료`),
  ]);
  const conditions = [previousQuests || prerequisite.trim(), requirements?.replace(/\s+/g, " "), ...accessConditions].filter(Boolean);
  return conditions.join(" · ") || "선행 퀘스트 없음";
}
function traderQuestAccessMet(trader: string, payload: QuestPayload, completed: Set<number>, activeQuests: Set<number>, storyProgress: StoryProgress) {
  if (["Prapor", "Skier", "Mechanic", "Peacekeeper"].includes(trader) && (storyProgress.Tour ?? "not-started") === "not-started") return false;
  const accessQuest = trader === "Jaeger" ? { title: "Introduction", accept: false }
    : trader === "Ref" ? { title: "Easy Money - Part 1", accept: false }
      : trader === "Peacekeeper" ? { title: "Friend From the West - Part 2", accept: false }
        : trader === "BTR Driver" ? { title: "A Helping Hand", accept: true }
          : null;
  if (!accessQuest) return true;
  const quest = payload.quests.find((item) => item.title === accessQuest.title);
  if (!quest) return false;
  return completed.has(quest.id) || (accessQuest.accept && activeQuests.has(quest.id));
}
function hasUnresolvedQuestRequirement(requirements: string, quests: QuestRecord[]) {
  let questList = false;
  for (const rawLine of requirements.split("\n")) {
    const line = rawLine.trim().replace(/^[*#:-]+\s*/, "");
    if (!line) continue;
    if (line.startsWith("모드별 요구조건:")) continue;
    if (/^complete the quests?:$/i.test(line)) { questList = true; continue; }
    if (questList) {
      if (!prerequisiteGroups(line, quests).length) return true;
      continue;
    }
    if (/must be playing in the seasonal mode|only obtainable by (?:bear|usec) pmcs|only available to buyers of the .* edition/i.test(line)) continue;
    if (/(?:must be|reach|required(?: to start)?|minimum)\s+(?:a\s+)?level\s+\d+|\blevel\s+\d+\s+(?:is required|minimum)/i.test(line)) continue;
    if (/(?:reach\s+)?(?:loyalty level|LL)\s*[1-4]\s+with\s+/i.test(line)) continue;
    if (/scav karma of (?:at least\s+)?[+-]?\d+(?:\.\d+)?/i.test(line)) continue;
    if (/(?:must\s+)?accept\s+.+?(?:\s+to obtain this quest)?[.!]?$/i.test(line)) continue;
    if (/(?:unlock|unlocks)\s+.+?\s+after completion of\s+.+/i.test(line)) continue;
    if (/\bcomplete\s+.+/i.test(line)) continue;
    if (/story chapter/i.test(line)) continue;
    return true;
  }
  return false;
}
function questConditionsMet(quest: QuestRecord, payload: QuestPayload, completed: Set<number>, completedAt: Record<number, number>, activeQuests: Set<number>, failedQuests: Set<number>, profile: PlayerProfile, storyProgress: StoryProgress) {
  if (!isQuestAvailableInMode(quest, profile.prestigeMode)) return false;
  if (quest.customAccess?.enabled) {
    const access = quest.customAccess;
    if (access.playerLevel > profile.level) return false;
    if (!traderQuestAccessMet(access.trader, payload, completed, activeQuests, storyProgress)) return false;
    const traderRequirements = access.traderRequirements?.length ? access.traderRequirements : [{ trader: access.trader, loyaltyLevel: access.loyaltyLevel, minimumReputation: access.minimumReputation }];
    for (const requirement of traderRequirements) {
      if (!traderQuestAccessMet(requirement.trader, payload, completed, activeQuests, storyProgress)) return false;
      const traderRep = profile.traderRep[requirement.trader] ?? 0;
      if (requirement.loyaltyLevel > 0 && (traderLevel(requirement.trader, traderRep, profile.level, profile.traderSales[requirement.trader] ?? 0) ?? 0) < requirement.loyaltyLevel) return false;
      if (requirement.minimumReputation != null && traderRep < requirement.minimumReputation) return false;
    }
    if (access.prerequisiteQuestCount > 0) {
      const normalized = (value: string) => value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
      const namedQuests = access.prerequisiteQuestTitles.map((title) => {
        const key = normalized(title);
        return payload.quests.find((candidate) => normalized(candidate.title) === key || normalized(candidate.titleKo) === key || normalized(questWikiPage(candidate)) === key);
      }).filter((candidate): candidate is QuestRecord => !!candidate);
      const candidates = access.prerequisiteQuestTitles.length ? namedQuests : payload.quests.filter((candidate) => {
        if (getQuestTrader(candidate) !== access.trader) return false;
        return access.loyaltyLevel === 0 || (explicitTraderLevel(candidate) ?? 0) <= access.loyaltyLevel;
      });
      if (candidates.length < access.prerequisiteQuestCount || candidates.filter((candidate) => completed.has(candidate.id)).length < access.prerequisiteQuestCount) return false;
    }
    const requirements = getQuestRequirements(quest);
    const skillMatch = requirements.match(/(?:required\s+)?(\d+)\s+([A-Za-z ]+?)\s+skill\s+level/i);
    if (skillMatch) {
      const skill = skillCatalog.find((item) => item.name.toLowerCase() === skillMatch[2].trim().toLowerCase());
      if (skill && (profile.skills[skill.id] ?? 0) < Number(skillMatch[1])) return false;
    }
    if (/must be playing in the seasonal mode/i.test(requirements) || /only obtainable by BEAR PMCs/i.test(requirements) || /only obtainable by buyers of the .* edition/i.test(requirements)) return false;
    for (const chapter of mainStoryChapters) {
      if (!requirements.toLowerCase().includes(chapter.title.toLowerCase()) || !/story chapter/i.test(requirements)) continue;
      const state = storyProgress[chapter.title] ?? "not-started";
      const explicitlyNeedsCompletion = new RegExp(`complete[^.\\n]*story chapter[^.\\n]*${chapter.title}`, "i").test(requirements);
      if (state === "not-started" || (explicitlyNeedsCompletion && state !== "completed")) return false;
    }
    return true;
  }
  const modeData = questAccessData.modes[profile.prestigeMode === "PVE" ? "pve" : "pvp"][questWikiPage(quest)];
  const apiParentFor = (requirement: QuestAccessTaskRequirement) => {
    const parentKey = questPageKey(requirement.page);
    const parentTitleKey = questPageKey(requirement.title);
    return payload.quests.find((candidate) => questPageKey(questWikiPage(candidate)) === parentKey || questPageKey(candidate.title) === parentTitleKey);
  };
  const wikiConditionsAvailable = quest.wikiPrerequisites !== undefined;
  const enforceApiRequirements = modeData?.some((variant) => variant.enforceRequirements) ?? false;
  const apiPrerequisitesAvailable = (!wikiConditionsAvailable || enforceApiRequirements) && modeData !== undefined && modeData.every((variant) => variant.taskRequirements.every((requirement) => !!apiParentFor(requirement)) && (variant.taskRequirementGroups ?? []).every((group) => group.every((requirement) => !!apiParentFor(requirement))) && (variant.taskCountRequirements ?? []).every((condition) => condition.tasks.every((requirement) => !!apiParentFor(requirement))));
  const apiTaskRequirementMet = (requirement: QuestAccessTaskRequirement) => {
    const parent = apiParentFor(requirement);
    if (!parent) return false;
    const statuses = requirement.statuses.map((status) => status.toLowerCase());
    return statuses.some((status) => status === "complete" ? completed.has(parent.id) : status === "active" ? activeQuests.has(parent.id) : status === "failed" ? failedQuests.has(parent.id) : false);
  };
  const meetsModeAccess = (variant: QuestAccessVariant) => profile.level >= variant.playerLevel && (variant.enforceRequirements || !wikiConditionsAvailable ? variant.traderRequirements.every((requirement) => {
    const actual = requirement.type === "level"
      ? traderLevel(requirement.trader, profile.traderRep[requirement.trader] ?? 0, profile.level, profile.traderSales[requirement.trader] ?? 0) ?? 0
      : profile.traderRep[requirement.trader] ?? 0;
    return questRequirementMet(actual, requirement);
  }) : true) && (variant.enforceRequirements || !wikiConditionsAvailable ? variant.taskRequirements.every(apiTaskRequirementMet) && (variant.taskRequirementGroups ?? []).every((group) => group.some(apiTaskRequirementMet)) && (variant.taskCountRequirements ?? []).every((condition) => condition.tasks.filter(apiTaskRequirementMet).length >= condition.count) : true);
  if (modeData?.length && !modeData.some(meetsModeAccess)) return false;
  const questTraders = getQuestTrader(quest).split(/\s+or\s+/i);
  const explicitTraderAccess = enforceApiRequirements && modeData!.some((variant) => variant.traderRequirements.some((requirement) => questTraders.includes(requirement.trader)));
  if (!explicitTraderAccess && !questTraders.some((trader) => traderQuestAccessMet(trader, payload, completed, activeQuests, storyProgress))) return false;
  const prerequisite = getQuestPrerequisites(quest).trim();
  if (prerequisite && !apiPrerequisitesAvailable) {
    const groups = prerequisiteGroups(prerequisite, payload.quests);
    if (!groups.length && !/^see requirements$/i.test(prerequisite)) return false;
    const prerequisiteAccepted = /^accept\s+/i.test(prerequisite);
    if (groups.some((group) => !group.some((questId) => completed.has(questId) || (prerequisiteAccepted && activeQuests.has(questId))))) return false;
  }
  const requirements = getQuestRequirements(quest);
  const levelMatch = apiPrerequisitesAvailable ? null : requirements.match(/(?:must be|reach|required(?: to start)?|minimum)\s+(?:a\s+)?level\s+(\d+)|\blevel\s+(\d+)\s+(?:is required|minimum)/i);
  if (levelMatch && profile.level < Number(levelMatch[1] ?? levelMatch[2])) return false;
  const skillMatch = requirements.match(/(?:required\s+)?(\d+)\s+([A-Za-z ]+?)\s+skill\s+level/i);
  if (skillMatch) {
    const skill = skillCatalog.find((item) => item.name.toLowerCase() === skillMatch[2].trim().toLowerCase());
    if (skill && (profile.skills[skill.id] ?? 0) < Number(skillMatch[1])) return false;
  }
  const loyaltyRequirements = apiPrerequisitesAvailable ? [] : [...requirements.matchAll(/(?:reach\s+)?(?:loyalty level|LL)\s*([1-4])\s+with\s+([^.!\n]+)/gi)];
  for (const match of loyaltyRequirements) {
    const level = Number(match[1]);
    const namedTraders = traderOrder.filter((name) => match[2].toLowerCase().includes(name.toLowerCase()));
    if (namedTraders.some((name) => (traderLevel(name, profile.traderRep[name] ?? 0, profile.level, profile.traderSales[name] ?? 0) ?? 0) < level)) return false;
  }
  const acceptanceRequirements = apiPrerequisitesAvailable ? [] : [...requirements.matchAll(/(?:must\s+)?accept\s+(.+?)(?:\s+to obtain this quest)?[.!]?$/gim)];
  for (const match of acceptanceRequirements) {
    const groups = prerequisiteGroups(match[1], payload.quests);
    if (!groups.length || groups.some((group) => !group.some((questId) => completed.has(questId) || activeQuests.has(questId)))) return false;
  }
  const timedUnlockRequirements = [...requirements.matchAll(/unlock(?:s|ed)?\s+(\d+)\s+(hours?|minutes?)\s+after completion of\s+([^.\n]+)/gi)];
  for (const match of timedUnlockRequirements) {
    const groups = prerequisiteGroups(match[3], payload.quests);
    if (!groups.length) return false;
    const delay = Number(match[1]) * (/hour/i.test(match[2]) ? 60 * 60 * 1000 : 60 * 1000);
    for (const group of groups) {
      const completedOptions = group.filter((questId) => completed.has(questId));
      if (!completedOptions.length) return false;
      if (!completedOptions.some((questId) => !completedAt[questId] || Date.now() - completedAt[questId] >= delay)) return false;
    }
  }
  // Do not assign an unnamed LL requirement to the quest's issuer.
  const karma = requirements.match(/scav karma of (?:at least\s+)?([+-]?\d+(?:\.\d+)?)/i);
  if (karma) {
    const required = Number(karma[1]);
    const actual = profile.traderRep.Fence ?? 0;
    if (/at least/i.test(karma[0]) ? actual < required : required < 0 ? actual > required : actual < required) return false;
  }
  if (/must be playing in the seasonal mode/i.test(requirements)) return false;
  if (/only obtainable by BEAR PMCs/i.test(requirements)) return false;
  if (/only obtainable by buyers of the .* edition/i.test(requirements)) return false;
  if (hasUnresolvedQuestRequirement(requirements, payload.quests)) return false;
  const namedRequirementQuests = apiPrerequisitesAvailable ? [] : prerequisiteGroups(requirements, payload.quests);
  if (!apiPrerequisitesAvailable && /complete the quests?:/i.test(requirements) && namedRequirementQuests.some((group) => !group.some((questId) => completed.has(questId)))) return false;
  for (const line of (apiPrerequisitesAvailable ? [] : requirements.split("\n").map((value) => value.trim()).filter((value) => /^complete\s+(?!the quests?:)/i.test(value)))) {
    const groups = prerequisiteGroups(line, payload.quests);
    if (!groups.length || groups.some((group) => !group.some((questId) => completed.has(questId)))) return false;
  }
  for (const chapter of mainStoryChapters) {
    if (!requirements.toLowerCase().includes(chapter.title.toLowerCase()) || !/story chapter/i.test(requirements)) continue;
    const state = storyProgress[chapter.title] ?? "not-started";
    const explicitlyNeedsCompletion = new RegExp(`complete[^.\
]*story chapter[^.\
]*${chapter.title.replace(/[.*+?^${}()|[\\]\\\\]/g, "\\\\$&")}`, "i").test(requirements);
    if (state === "not-started" || (explicitlyNeedsCompletion && state !== "completed")) return false;
  }
  return true;
}
const mainStoryChapters = [
  { title: "Tour", description: storyChapterDescriptions.Tour, url: "https://escapefromtarkov.fandom.com/wiki/Tour" },
  { title: "Falling Skies", description: storyChapterDescriptions["Falling Skies"], url: "https://escapefromtarkov.fandom.com/wiki/Falling_Skies" },
  { title: "The Ticket", description: "타르코프를 빠져나갈 단서를 쫓고, 핵심 인물들과의 선택을 통해 이야기의 결말로 이어지는 길을 결정합니다.", url: "https://escapefromtarkov.fandom.com/wiki/The_Ticket" },
  { title: "Batya", description: storyChapterDescriptions.Batya, url: "https://escapefromtarkov.fandom.com/wiki/Batya" },
  { title: "Accidental Witness", description: storyChapterDescriptions["Accidental Witness"], url: "https://escapefromtarkov.fandom.com/wiki/Accidental_Witness" },
  { title: "Blue Fire", description: storyChapterDescriptions["Blue Fire"], url: "https://escapefromtarkov.fandom.com/wiki/Blue_Fire" },
  { title: "Boreas", description: "봉쇄된 핀란드만의 핵 추진 쇄빙선 보레아스를 조사해 선박과 화물, 승무원에게 무슨 일이 있었는지 밝혀냅니다.", url: "https://escapefromtarkov.fandom.com/wiki/Boreas" },
  { title: "The Labyrinth", description: storyChapterDescriptions["The Labyrinth"], url: "https://escapefromtarkov.fandom.com/wiki/The_Labyrinth_(story_chapter)" },
  { title: "The Unheard", description: storyChapterDescriptions["The Unheard"], url: "https://escapefromtarkov.fandom.com/wiki/The_Unheard" },
  { title: "They Are Already Here", description: "기이한 상징과 컬티스트의 흔적을 여러 지역에서 추적하고, Eye of the World와 ARRS 시설의 비밀을 조사합니다.", url: "https://escapefromtarkov.fandom.com/wiki/They_Are_Already_Here" },
];
const traderPortraitSlug: Record<string, string> = { Prapor: "prapor", Therapist: "therapist", Fence: "fence", Skier: "skier", Peacekeeper: "peacekeeper", Mechanic: "mechanic", Ragman: "ragman", Jaeger: "jaeger", Lightkeeper: "lightkeeper", Ref: "ref", "BTR Driver": "btr-driver" };

function MapMarkerSettings({ defaults, onChange }: { defaults: Record<string, MarkerCategoryId[]>; onChange: (mapId: string, value: MarkerCategoryId[]) => void }) {
  const [maps, setMaps] = useState<MapOption[]>([]);
  const [selectedMapId, setSelectedMapId] = useState("*");
  const [exportStatus, setExportStatus] = useState("");
  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/maps/catalog.json"), fetch("/maps/regular.json")]).then(async ([catalogResponse, mapsResponse]) => {
      if (!catalogResponse.ok || !mapsResponse.ok) return;
      const catalog = await catalogResponse.json() as MapCatalogEntry[];
      const payload = await mapsResponse.json();
      const source = Object.values((payload.data?.maps ?? payload) as Record<string, TarkovMap>);
      const options = toMapOptions(source, catalog);
      if (!cancelled) setMaps(options);
    }).catch((error) => console.error("Failed to load maps for marker defaults", error));
    return () => { cancelled = true; };
  }, []);
  const selected = defaults[selectedMapId] ?? defaults["*"] ?? markerCategories.map((category) => category.id);
  const toggle = (id: MarkerCategoryId) => onChange(selectedMapId, selected.includes(id) ? selected.filter((value) => value !== id) : [...selected, id]);
  const exportMarkerEdits = async () => {
    const keys = ["fieldnote.mapMarkerLabels", "fieldnote.mapMarkerCategories", "fieldnote.mapMarkerPositions", "fieldnote.deletedMapMarkers", USER_QUEST_PINS_KEY];
    const edits = Object.fromEntries(keys.map((key) => {
      try { return [key, JSON.parse(localStorage.getItem(key) ?? "{}")]; } catch { return [key, {}]; }
    }));
    const contents = JSON.stringify({ schemaVersion: 1, source: "Tarkov Companion map marker edits", exportedAt: new Date().toISOString(), defaultVisibleCategories: defaults, edits }, null, 2);
    setExportStatus("");
    try {
      const path = await invoke<string | null>("save_export_json", { contents, suggestedName: "fieldnote.mapMarkerEdits.json" });
      setExportStatus(path ? "저장 완료: " + path : "저장을 취소했습니다.");
    } catch (error) {
      setExportStatus("저장하지 못했습니다: " + (error instanceof Error ? error.message : String(error)));
    }
  };
  return <section className="panel settings-panel map-marker-default-settings"><div className="panel-heading"><div><span className="eyebrow">MAP MARKERS</span><h3>{"\uB9F5 \uD0ED \uAE30\uBCF8 \uD45C\uC2DC \uB9C8\uCEE4"}</h3></div><MapPin size={18} className="panel-icon" /></div><p className="field-hint">{"\uB9F5\uBCC4\uB85C \uB9F5 \uD0ED\uC5D0 \uCC98\uC74C \uB4E4\uC5B4\uAC14\uC744 \uB54C \uBCF4\uC5EC\uC904 \uB9C8\uCEE4\uB97C \uC800\uC7A5\uD569\uB2C8\uB2E4."}</p><label className="map-marker-default-map"><span>적용할 지도</span><select value={selectedMapId} onChange={(event) => setSelectedMapId(event.target.value)}><option value="*">전체 지도 기본값</option>{maps.map((map) => <option key={map.normalizedName} value={map.normalizedName}>{map.displayName}</option>)}</select></label><div className="map-marker-default-grid">{markerCategories.map((category) => <label key={category.id}><input type="checkbox" checked={selected.includes(category.id)} onChange={() => toggle(category.id)} /><span>{category.label}</span></label>)}</div><button type="button" className="scanner-restart-button" onClick={() => void exportMarkerEdits()}>마커 편집 데이터 내보내기</button>{exportStatus && <small role="status" className="field-hint">{exportStatus}</small>}</section>;
}

function QuestEditExportSettings() {
  const [status, setStatus] = useState("");
  const exportQuestEdits = async () => {
    const raw = localStorage.getItem("fieldnote.questEdits") ?? "{}";
    const contents = JSON.stringify({ schemaVersion: 1, source: "fieldnote.questEdits", exportedAt: new Date().toISOString(), edits: JSON.parse(raw) }, null, 2);
    setStatus("");
    try {
      const path = await invoke<string | null>("save_export_json", { contents, suggestedName: "fieldnote.questEdits.json" });
      setStatus(path ? "저장 완료: " + path : "저장을 취소했습니다.");
    } catch (error) {
      setStatus("저장하지 못했습니다: " + (error instanceof Error ? error.message : String(error)));
    }
  };
  return <section className="panel settings-panel"><div className="panel-heading"><div><span className="eyebrow">QUEST DATA</span><h3>{"\uD018\uC2A4\uD2B8 \uD3B8\uC9D1 \uB370\uC774\uD130"}</h3></div></div><p className="field-hint">{"\uC774 \uAE30\uAE30\uC5D0 \uC800\uC7A5\uB41C \uD018\uC2A4\uD2B8 \uC218\uC815 \uBC0F \uC0C8 \uD018\uC2A4\uD2B8\uB97C JSON \uD30C\uC77C\uB85C \uB0B4\uBCF4\uB0B4\uAE30\uD569\uB2C8\uB2E4."}</p><button type="button" className="scanner-restart-button" onClick={() => void exportQuestEdits()}>{"\uB85C\uCEEC \uD3B8\uC9D1 \uB0B4\uBCF4\uB0B4\uAE30"}</button>{status && <small role="status" className="field-hint">{status}</small>}</section>;
}

function SettingsPage(props: { defaultMapMarkerCategories: Record<string, MarkerCategoryId[]>; setDefaultMapMarkerCategories: (mapId: string, value: MarkerCategoryId[]) => void; questVisibility: QuestVisibility; setQuestVisibility: (value: QuestVisibility) => void; showCompletedQuests: boolean; setShowCompletedQuests: (value: boolean) => void; showPastEventQuests: boolean; setShowPastEventQuests: (value: boolean) => void; screenshotShortcut: string; setScreenshotShortcut: (value: string) => void; screenshotDelayMs: number; setScreenshotDelayMs: (value: number) => void; screenshotShortcutStatus: string; screenshotFolder: string; setScreenshotFolder: (value: string) => void; itemScannerEnabled: boolean; setItemScannerEnabled: (value: boolean) => void; itemScannerStatus: string; itemScannerRestarting: boolean; restartItemScanner: () => void }) {
  return <div className="page-content settings-page-content"><div className="scanner-settings-grid"><ItemScannerSettings enabled={props.itemScannerEnabled} setEnabled={props.setItemScannerEnabled} status={props.itemScannerStatus} restarting={props.itemScannerRestarting} onRestart={props.restartItemScanner} /><ScreenshotTrackingSettings shortcut={props.screenshotShortcut} setShortcut={props.setScreenshotShortcut} delayMs={props.screenshotDelayMs} setDelayMs={props.setScreenshotDelayMs} status={props.screenshotShortcutStatus} folder={props.screenshotFolder} setFolder={props.setScreenshotFolder} /></div><QuestSettingsPanel {...props} /><QuestEditExportSettings /><MapMarkerSettings defaults={props.defaultMapMarkerCategories} onChange={props.setDefaultMapMarkerCategories} /><EditDataImportSettings /><TabOrderSettings /></div>;
}

function ItemScannerSettings({ enabled, setEnabled, status, restarting, onRestart }: { enabled: boolean; setEnabled: (value: boolean) => void; status: string; restarting: boolean; onRestart: () => void }) {
  return <section className="panel settings-panel item-scanner-settings"><div className="panel-heading"><div><span className="eyebrow">ITEM SCANNER</span><h3>아이템 자동 스캐너</h3></div><Crosshair size={18} className="panel-icon" /></div><p className="field-hint">켜면 커서 주변 화면만 주기적으로 읽어 아이템 이름을 찾고, 시세를 별도 창에 표시합니다. 게임 메모리에는 접근하지 않습니다.</p><label className="item-scanner-toggle"><span><b>마우스 오버 자동 인식</b><small>{status || "꺼짐"}</small></span><input type="checkbox" checked={enabled} disabled={restarting} onChange={(event) => setEnabled(event.target.checked)} /></label><button type="button" className="scanner-restart-button" disabled={!enabled || restarting} onClick={onRestart}>{restarting ? "다시 시작 중…" : "스캐너 창 다시 시작"}</button></section>;
}

function ScreenshotTrackingSettings({ shortcut, setShortcut, delayMs, setDelayMs, status, folder, setFolder }: { shortcut: string; setShortcut: (value: string) => void; delayMs: number; setDelayMs: (value: number) => void; status: string; folder: string; setFolder: (value: string) => void }) {
  const [capturing, setCapturing] = useState(false);
  const setShortcutRef = useRef(setShortcut);
  setShortcutRef.current = setShortcut;
  useEffect(() => {
    if (!capturing) return;
    localStorage.setItem("fieldnote.capturingScreenshotShortcut", "true");
    const captureKey = (event: globalThis.KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") { setCapturing(false); return; }
      const value = shortcutFromKeyboardEvent(event);
      if (!value) return;
      setShortcutRef.current(value);
      setCapturing(false);
    };
    window.addEventListener("keydown", captureKey, true);
    return () => {
      window.removeEventListener("keydown", captureKey, true);
      localStorage.removeItem("fieldnote.capturingScreenshotShortcut");
    };
  }, [capturing]);
  return <section className="panel settings-panel screenshot-tracking-settings"><div className="panel-heading"><div><span className="eyebrow">WHERE AM I</span><h3>스크린샷 위치 감지</h3></div><Crosshair size={18} className="panel-icon" /></div>
    <p className="field-hint">게임에서 사용하는 스크린샷 키를 등록하면, 해당 키를 누른 뒤 새 스크린샷 파일명에서 좌표와 방향을 읽습니다.</p>
    <div className="screenshot-shortcut-row"><label htmlFor="screenshot-shortcut">스크린샷 키</label><input id="screenshot-shortcut" readOnly value={capturing ? "키 조합을 누르세요 (Esc 취소)" : shortcut || "미설정"} /><button type="button" onClick={() => { setCapturing(true); }}>{capturing ? "입력 대기 중" : "키 지정"}</button></div>
    <label className="screenshot-folder-setting"><span>스크린샷 폴더 위치</span><input value={folder} onChange={(event) => setFolder(event.target.value)} placeholder="내 문서\\Escape from Tarkov\\Screenshots" /><small>게임 설정에서 스크린샷 저장 위치를 변경했다면 같은 경로를 입력하세요.</small></label>
    <label className="screenshot-delay-control"><span>파일 확인 지연 <b>{(delayMs / 1000).toFixed(1)}초</b></span><input type="range" min={100} max={2000} step={100} value={delayMs} onChange={(event) => setDelayMs(Number(event.target.value))} /><small>스크린샷 키 입력 후 파일이 생성될 때까지 기다리는 시간입니다.</small></label>
    <p className="field-hint" role="status">{status || "전역 단축키 등록 상태가 여기에 표시됩니다."}</p>
  </section>;
}

function TabOrderSettings() {
  const [order, setOrder] = useState<Tab[]>(() => { try { return normalizeNavOrder(JSON.parse(localStorage.getItem(NAV_ORDER_KEY) ?? "[]")); } catch { return normalizeNavOrder([]); } });
  const [hidden, setHidden] = useState<Tab[]>(() => { try { return normalizeHiddenTabs(JSON.parse(localStorage.getItem(NAV_HIDDEN_KEY) ?? "[]")); } catch { return []; } });
  const [draggedTab, setDraggedTab] = useState<Tab | null>(null);
  const [dropTarget, setDropTarget] = useState<{ label: Tab; position: "before" | "after" } | null>(null);
  const pointerDrag = useRef<{ source: Tab; pointerId: number; target: Tab | null; position: "before" | "after" } | null>(null);
  const update = (next: Tab[], nextHidden = hidden) => {
    setOrder(next);
    setHidden(nextHidden);
    localStorage.setItem(NAV_ORDER_KEY, JSON.stringify(next));
    localStorage.setItem(NAV_HIDDEN_KEY, JSON.stringify(nextHidden));
    window.dispatchEvent(new CustomEvent("fieldnote-nav-order", { detail: { order: next, hidden: nextHidden } }));
  };
  const toggleHidden = (label: Tab, visible: boolean) => update(order, visible ? hidden.filter((item) => item !== label) : [...hidden, label]);
  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    update(next);
  };
  const reorderByDrop = (source: Tab, target: Tab, position: "before" | "after") => {
    if (source === target) return;
    const next = [...order];
    const from = next.indexOf(source);
    const to = next.indexOf(target);
    if (from < 0 || to < 0) return;
    next.splice(from, 1);
    const insertionIndex = to + (from < to ? -1 : 0) + (position === "after" ? 1 : 0);
    next.splice(insertionIndex, 0, source);
    update(next);
  };
  const updatePointerDropTarget = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = pointerDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const row = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>("[data-tab-order]");
    const target = row?.dataset.tabOrder as Tab | undefined;
    if (!row || !target || target === drag.source) {
      drag.target = null;
      setDropTarget(null);
      return;
    }
    const rect = row.getBoundingClientRect();
    const position = event.clientY < rect.top + rect.height / 2 ? "before" : "after";
    drag.target = target;
    drag.position = position;
    setDropTarget((current) => current?.label === target && current.position === position ? current : { label: target, position });
  };
  const finishPointerDrag = (event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) => {
    const drag = pointerDrag.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    pointerDrag.current = null;
    if (!cancelled && drag.target) reorderByDrop(drag.source, drag.target, drag.position);
    setDraggedTab(null);
    setDropTarget(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return <div className="page-content settings-page"><section className="panel settings-panel tab-order-panel"><div className="panel-heading"><div><span className="eyebrow">SIDEBAR NAVIGATION</span><h3>탭 순서와 표시</h3></div><button type="button" className="tab-order-reset" onClick={() => update(normalizeNavOrder([]), [])}>기본 설정으로 초기화</button></div><p className="field-hint">위·아래 버튼으로 사이드바 탭의 순서를 바꾸고, 표시 스위치로 원하지 않는 탭을 숨깁니다. 변경 사항은 이 기기에 저장됩니다. 설정 탭은 항상 표시됩니다.</p><ol className="tab-order-list">{order.map((label, index) => { const item = navItems.find((entry) => entry.label === label)!; const Icon = item.icon; return <li key={label} data-tab-order={label} className={`${hidden.includes(label) ? "tab-hidden" : ""}${draggedTab === label ? " tab-dragging" : ""}${dropTarget?.label === label ? ` tab-drop-${dropTarget.position}` : ""}`}><span className="tab-order-title"><button type="button" className="tab-drag-handle" aria-label={`${label} \uD0ED \uC21C\uC11C \uB4DC\uB798\uADF8`} title="\uB4DC\uB798\uADF8\uD558\uC5EC \uC21C\uC11C \uBCC0\uACBD" onPointerDown={(event) => { if (event.button !== 0) return; event.preventDefault(); pointerDrag.current = { source: label, pointerId: event.pointerId, target: null, position: "before" }; setDraggedTab(label); setDropTarget(null); event.currentTarget.setPointerCapture(event.pointerId); }} onPointerMove={updatePointerDropTarget} onPointerUp={(event) => finishPointerDrag(event)} onPointerCancel={(event) => finishPointerDrag(event, true)}><GripVertical size={16} /></button><Icon size={16} /><b>{label}</b></span><div><label className="tab-visibility-toggle"><span>표시</span><input type="checkbox" role="switch" aria-label={`${label} 탭 표시`} checked={!hidden.includes(label)} disabled={!hidden.includes(label) && hidden.length >= order.length - 1} onChange={(event) => toggleHidden(label, event.target.checked)} /></label><button type="button" aria-label={`${label} 위로 이동`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></button><button type="button" aria-label={`${label} 아래로 이동`} disabled={index === order.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button></div></li>; })}</ol></section></div>;
}

function QuestSettingsPanel({ questVisibility, setQuestVisibility, showCompletedQuests, setShowCompletedQuests, showPastEventQuests, setShowPastEventQuests }: { questVisibility: QuestVisibility; setQuestVisibility: (value: QuestVisibility) => void; showCompletedQuests: boolean; setShowCompletedQuests: (value: boolean) => void; showPastEventQuests: boolean; setShowPastEventQuests: (value: boolean) => void }) {
  return <div className="page-content settings-page"><div className="page-heading"><div><div className="eyebrow"><span className="live-dot" /> FIELDNOTE CONFIGURATION</div><h1>설정 <em>환경 설정</em></h1><p>퀘스트 목록에 표시할 임무 범위를 선택합니다.</p></div></div><section className="panel settings-panel"><div className="panel-heading"><div><span className="eyebrow">QUEST DISPLAY</span><h3>퀘스트 표시 조건</h3></div><Settings size={18} className="panel-icon" /></div><label className={`settings-choice ${questVisibility === "available" ? "selected" : ""}`}><input type="radio" name="quest-visibility" checked={questVisibility === "available"} onChange={() => setQuestVisibility("available")} /><span><strong>조건이 충족된 퀘스트만 보기</strong><small>프로필 레벨, 보유 스킬, 완료한 선행 퀘스트, 상인 평판 등 확인 가능한 조건을 적용합니다.</small></span></label><label className={`settings-choice ${questVisibility === "all" ? "selected" : ""}`}><input type="radio" name="quest-visibility" checked={questVisibility === "all"} onChange={() => setQuestVisibility("all")} /><span><strong>모든 퀘스트 보기</strong><small>잠금 여부와 관계없이 전체 퀘스트를 표시합니다.</small></span></label><div className="settings-divider" /><div className="settings-toggle-row"><span><strong>완료한 퀘스트 표시</strong><small>끄면 완료 표시된 퀘스트를 목록에서 숨깁니다. 완료 상태는 유지됩니다.</small></span><input type="checkbox" role="switch" aria-label="완료한 퀘스트 표시" checked={showCompletedQuests} onChange={(event) => setShowCompletedQuests(event.target.checked)} /></div><div className="settings-toggle-row"><span><strong>지난 이벤트 퀘스트 표시</strong><small>끄면 크리스마스·할로윈 등 기간 한정 이벤트 임무를 퀘스트 목록에서 숨깁니다.</small></span><input type="checkbox" role="switch" aria-label="지난 이벤트 퀘스트 표시" checked={showPastEventQuests} onChange={(event) => setShowPastEventQuests(event.target.checked)} /></div><p className="field-hint">선택은 이 기기에 자동 저장됩니다. 위키 데이터에 조건이 명시되지 않은 임무는 조건 충족 보기에서 제외될 수 있습니다.</p></section></div>;
}

function isPastEventQuest(quest: QuestRecord) {
  const eventPattern = /afterparty|christmas|new year|halloween|snow maiden|easter|valentine|anniversary|april fools|seasonal mode|event quest/i;
  return eventPattern.test(`${quest.title ?? ""} ${typeof quest.content === "string" ? quest.content.slice(0, 1_200) : ""}`);
}

function StoryChapterInfo({ chapter }: { chapter: string }) {
  const note = storyChapterNotes[chapter];
  if (!note) return null;
  return <section className="story-chapter-info"><span className="eyebrow">WIKI STORY NOTES</span><p>{note.overview}</p>{note.choices && <p className="story-choice-note">선택·분기: {note.choices}</p>}{!!note.achievements?.length && <p className="story-achievement-note">관련 업적: {note.achievements.join(" · ")}</p>}<small>내용과 업적 조건은 영문 위키 챕터 문서를 기준으로 요약했습니다.</small></section>;
}

function StoryChapterGuide({ chapter, completedObjectives, onObjectiveChange, steps: editedSteps, ending = "Savior", completedCommonObjectives = [], onCommonObjectiveChange }: { chapter: string; completedObjectives: number[]; onObjectiveChange: (index: number, count: number) => void; steps?: StoryGuideStepWithImages[]; ending?: TicketEnding; completedCommonObjectives?: number[]; onCommonObjectiveChange?: (index: number, count: number) => void }) {
  const [chapterEdit, setChapterEdit] = useState<StoryChapterEdit | undefined>();
  useEffect(() => {
    let cancelled = false;
    void loadStoryChapterEdits().then((edits) => { if (!cancelled) setChapterEdit(normalizeStoryChapterEdit(edits[chapter] as Partial<StoryChapterEdit> | undefined, chapter)); }).catch((reason) => console.error("Failed to load story chapter edit", reason));
    const update = (event: Event) => { const detail = (event as CustomEvent<{ chapter: string; edit: StoryChapterEdit }>).detail; if (detail?.chapter === chapter) setChapterEdit(normalizeStoryChapterEdit(detail.edit, chapter)); };
    window.addEventListener("fieldnote-story-chapter-updated", update);
    return () => { cancelled = true; window.removeEventListener("fieldnote-story-chapter-updated", update); };
  }, [chapter]);
  const ticketCase = chapterEdit?.ticketArmoredCaseBranch ?? "keep";
  const ticketCaseGoals = chapterEdit?.ticketCaseGoals?.[ticketCase] ?? [];
  const ticketEndingGoals = chapterEdit?.ticketEndingGoals?.[ending] ?? [];
  const ticketCommonGoals = chapterEdit?.ticketCommonGoals ?? [];
  const steps: StoryGuideStepWithImages[] = chapter === "The Ticket" ? [...ticketCaseGoals, ...ticketEndingGoals, ...ticketCommonGoals] : editedSteps ?? chapterEdit?.steps ?? storyChapterGuides[chapter] ?? [];
  const sources = storyChapterSources[chapter] ?? [];
  const progressPairs = chapter === "The Ticket"
    ? [...ticketCaseGoals.map((step, index) => [step, completedObjectives[index] ?? 0] as const), ...ticketEndingGoals.map((step, index) => [step, completedObjectives[ticketCaseGoals.length + index] ?? 0] as const), ...ticketCommonGoals.map((step, index) => [step, completedCommonObjectives[index] ?? 0] as const)]
    : steps.map((step, index) => [step, completedObjectives[index] ?? 0] as const);
  const completedCount = progressPairs.filter(([step, value]) => value >= Math.max(1, step.count ?? 1)).length;
  const nextStep = progressPairs.find(([step, value]) => value < Math.max(1, step.count ?? 1))?.[0];
  return <section className="story-guide-panel" aria-label={`${chapter} 목표와 공략`}>
    <header><div><span className="eyebrow">OBJECTIVES · GUIDE</span><h3>목표와 진행 공략</h3></div><button type="button" className="quest-view-toggle" onClick={() => window.dispatchEvent(new CustomEvent("fieldnote-edit-story-chapter", { detail: chapter }))}>스토리 임무 편집</button><b>{completedCount}/{steps.length}</b></header>
    <p className="story-guide-intro">스토리 퀘스트 문서에 연결된 공략 흐름을 따라 단계별로 체크하세요. 첫 미완료 단계가 현재 진행할 목표로 표시됩니다.</p>
    {chapterEdit?.description && <p className="story-guide-intro">{chapterEdit.description}</p>}
    {nextStep ? <div className="story-guide-current"><span>현재 진행할 단계</span><strong>{nextStep.objective}</strong><p>{nextStep.guide}</p></div> : steps.length ? <div className="story-guide-current is-finished"><span>체크리스트 완료</span><strong>챕터 상태를 완료로 표시하면 다음 챕터로 넘어갑니다.</strong></div> : <div className="story-guide-current"><span>목표가 없습니다</span><strong>스토리 임무 편집에서 목표를 추가할 수 있습니다.</strong></div>}
    {chapter === "The Ticket" && <h4 className="story-objective-group-heading">Armored case 분기 목표 · {ticketCase === "keep" ? "보유" : "Prapor에게 전달"}</h4>}<ol className="story-walkthrough-steps">{steps.slice(0, chapter === "The Ticket" ? ticketCaseGoals.length : steps.length).map((step, index) => {
      const total = Math.max(1, step.count ?? 1);
      const current = Math.min(total, Math.max(0, completedObjectives[index] ?? 0));
      const isComplete = current >= total;
      const progressControl = total === 1
        ? <label className="story-walkthrough-check"><input type="checkbox" checked={isComplete} onChange={(event) => onObjectiveChange(index, event.target.checked ? 1 : 0)} /><span>{isComplete ? "이 단계 완료" : "이 단계까지 완료"}</span></label>
        : <div className="story-objective-counter"><span>목표 진행도</span><div><button type="button" aria-label="진행도 감소" disabled={current <= 0} onClick={() => onObjectiveChange(index, Math.max(0, current - 1))}><Minus size={13} /></button><b>{current}/{total}</b><button type="button" aria-label="진행도 증가" disabled={current >= total} onClick={() => onObjectiveChange(index, Math.min(total, current + 1))}><Plus size={13} /></button></div></div>;
      return <li key={`${chapter}-${index}`} className={isComplete ? "is-complete" : ""}>
        <details className="story-step-details">
          <summary><div className="story-walkthrough-heading"><span className="story-walkthrough-number">{String(index + 1).padStart(2, "0")}</span><h4>{step.objective}</h4></div>{isComplete && <span className="story-step-complete-badge">완료 ✓</span>}<span className="story-step-disclosure">세부 내용 <ChevronDown size={14} /></span></summary>
          <div className="story-step-details-content">{isComplete && <div className="story-completed-control">{progressControl}</div>}<div className="story-walkthrough-prose"><span>진행 순서와 공략</span><p>{step.guide}</p></div>{!!step.images?.length && <div className="story-step-images">{step.images.map((image, imageIndex) => <img key={String(imageIndex) + image.slice(0, 24)} src={image} alt={`${chapter} 목표 ${index + 1} 이미지 ${imageIndex + 1}`} />)}</div>}</div>
        </details>
        {!isComplete && progressControl}
      </li>;
    })}</ol>{chapter === "The Ticket" && <><h4 className="story-objective-group-heading">엔딩 분기 목표 · {ending}</h4><ol className="story-walkthrough-steps">{ticketEndingGoals.map((step, localIndex) => { const index = ticketCaseGoals.length + localIndex; const total = Math.max(1, step.count ?? 1); const current = Math.min(total, Math.max(0, completedObjectives[index] ?? 0)); const isComplete = current >= total; const progressControl = total === 1 ? <label className="story-walkthrough-check"><input type="checkbox" checked={isComplete} onChange={(event) => onObjectiveChange(index, event.target.checked ? 1 : 0)} /><span>{isComplete ? "이 단계 완료" : "이 단계까지 완료"}</span></label> : <div className="story-objective-counter"><span>목표 진행도</span><div><button type="button" disabled={current <= 0} onClick={() => onObjectiveChange(index, current - 1)}><Minus size={13} /></button><b>{current}/{total}</b><button type="button" disabled={current >= total} onClick={() => onObjectiveChange(index, current + 1)}><Plus size={13} /></button></div></div>; return <li key={`${chapter}-ending-${index}`} className={isComplete ? "is-complete" : ""}><details className="story-step-details"><summary><div className="story-walkthrough-heading"><span className="story-walkthrough-number">{String(index + 1).padStart(2, "0")}</span><h4>{step.objective}</h4></div>{isComplete && <span className="story-step-complete-badge">완료 ✓</span>}<span className="story-step-disclosure">세부 내용 <ChevronDown size={14} /></span></summary><div className="story-step-details-content">{isComplete && <div className="story-completed-control">{progressControl}</div>}<div className="story-walkthrough-prose"><span>진행 순서와 공략</span><p>{step.guide}</p></div>{!!step.images?.length && <div className="story-step-images">{step.images.map((image, imageIndex) => <img key={imageIndex} src={image} alt={`${chapter} 목표 ${index + 1} 이미지`} />)}</div>}</div></details>{!isComplete && progressControl}</li>; })}</ol><h4 className="story-objective-group-heading">{"\uD130\uBBF8\uB110 \uC9C4\uC785 \uC774\uD6C4 \uACF5\uD1B5 \uBAA9\uD45C"}</h4><ol className="story-walkthrough-steps">{ticketCommonGoals.map((step, localIndex) => { const index = ticketCaseGoals.length + ticketEndingGoals.length + localIndex; const total = Math.max(1, step.count ?? 1); const current = Math.min(total, Math.max(0, completedCommonObjectives[localIndex] ?? 0)); const isComplete = current >= total; const change = onCommonObjectiveChange ?? onObjectiveChange; const progressControl = total === 1 ? <label className="story-walkthrough-check"><input type="checkbox" checked={isComplete} onChange={(event) => change(localIndex, event.target.checked ? 1 : 0)} /><span>{isComplete ? "\uC774 \uB2E8\uACC4 \uC644\uB8CC" : "\uC774 \uB2E8\uACC4\uAE4C\uC9C0 \uC644\uB8CC"}</span></label> : <div className="story-objective-counter"><span>{"\uBAA9\uD45C \uC9C4\uD589\uB3C4"}</span><div><button type="button" disabled={current <= 0} onClick={() => change(localIndex, current - 1)}><Minus size={13} /></button><b>{current}/{total}</b><button type="button" disabled={current >= total} onClick={() => change(localIndex, current + 1)}><Plus size={13} /></button></div></div>; return <li key={chapter + "-common-" + localIndex} className={isComplete ? "is-complete" : ""}><details className="story-step-details"><summary><div className="story-walkthrough-heading"><span className="story-walkthrough-number">{String(index + 1).padStart(2, "0")}</span><h4>{step.objective}</h4></div>{isComplete && <span className="story-step-complete-badge">{"\uC644\uB8CC"} ✓</span>}<span className="story-step-disclosure">{"\uC138\uBD80 \uB0B4\uC6A9"} <ChevronDown size={14} /></span></summary><div className="story-step-details-content">{isComplete && <div className="story-completed-control">{progressControl}</div>}<div className="story-walkthrough-prose"><span>{"\uC9C4\uD589 \uC21C\uC11C\uC640 \uACF5\uB7B5"}</span><p>{step.guide}</p></div>{!!step.images?.length && <div className="story-step-images">{step.images.map((image, imageIndex) => <img key={imageIndex} src={image} alt={chapter + " objective " + (index + 1)} />)}</div>}</div></details>{!isComplete && progressControl}</li>; })}</ol></>}
    {!!sources.length && <details className="story-guide-sources"><summary>스토리 퀘스트 문서의 참고 공략 ({sources.length})</summary><ul>{sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noreferrer" onClick={(event) => { if (isTauri()) { event.preventDefault(); void openUrl(source.url).catch((reason) => console.error("Failed to open story walkthrough reference", reason)); } }}>{source.title} ↗</a></li>)}</ul></details>}
    <small>목표 체크 상태는 이 기기에 저장됩니다. 게임 패치와 분기 선택에 따라 진행 내용이 달라질 수 있습니다.</small>
  </section>;
}

type StoryGuideStepWithImages = StoryGuideStep & { images?: string[]; count?: number };
type TicketArmoredCaseBranch = "keep" | "prapor";
type StoryChapterMapMarker = { id: string; map: string; label: string; position: MapPosition; sourceMarkerId?: string; objectiveIndex?: number };
type StoryChapterEdit = { description: string; steps: StoryGuideStepWithImages[]; mark?: string; markers?: StoryChapterMapMarker[]; images?: string[]; ticketArmoredCaseBranch?: TicketArmoredCaseBranch; ticketEndingBranch?: TicketEnding; ticketCaseGoals?: Partial<Record<TicketArmoredCaseBranch, StoryGuideStepWithImages[]>>; ticketEndingGoals?: Partial<Record<TicketEnding, StoryGuideStepWithImages[]>>; ticketCommonGoals?: StoryGuideStepWithImages[] };
function normalizeStoryChapterEdit(value: Partial<StoryChapterEdit> | undefined, chapter: string): StoryChapterEdit | undefined {
  const defaults = chapter === "The Ticket" ? ticketStoryBase as Partial<StoryChapterEdit> : undefined;
  const source = value ? { ...defaults, ...value } : defaults;
  if (!source) return undefined;
  const steps: StoryGuideStepWithImages[] = (source.steps ?? storyChapterGuides[chapter] ?? []).map((step) => ({ ...step }));
  if (source.images?.length && steps.length && !steps.some((step) => step.images?.length)) steps[0] = { ...steps[0], images: source.images };
  const ticketCaseGoals = defaults?.ticketCaseGoals || source.ticketCaseGoals ? { ...defaults?.ticketCaseGoals, ...source.ticketCaseGoals } : { keep: steps.map((step) => ({ ...step })), prapor: [] };
  let ticketEndingGoals = defaults?.ticketEndingGoals || source.ticketEndingGoals ? { ...defaults?.ticketEndingGoals, ...source.ticketEndingGoals } : Object.fromEntries(Object.entries(ticketEndings).map(([ending, route]) => [ending, route.steps.map((objective) => ({ objective, guide: route.premise, count: 1 }))]));
  let ticketCommonGoals = source.ticketCommonGoals;
  if (chapter === "The Ticket" && ticketCommonGoals === undefined) {
    const fallenGoals = ticketEndingGoals.Fallen ?? [];
    if (fallenGoals.length >= 9) {
      ticketCommonGoals = fallenGoals.slice(8).map((goal) => ({ ...goal }));
      ticketEndingGoals = { ...ticketEndingGoals, Fallen: fallenGoals.slice(0, 8).map((goal) => ({ ...goal })) };
    }
  }
  return { description: source.description ?? "", steps, mark: source.mark, markers: (source.markers ?? []).map((marker) => ({ ...marker, objectiveIndex: Math.max(0, Math.floor(marker.objectiveIndex ?? 0)) })), ticketArmoredCaseBranch: source.ticketArmoredCaseBranch ?? "keep", ticketEndingBranch: source.ticketEndingBranch, ticketCaseGoals, ticketEndingGoals, ticketCommonGoals: ticketCommonGoals ?? [] };
}
function StoryChapterEditorModal({ chapter, initial, onCancel, onSave }: { chapter: string; initial: StoryChapterEdit; onCancel: () => void; onSave: (edit: StoryChapterEdit) => void }) {
  const [description, setDescription] = useState(initial.description);
  const [steps, setSteps] = useState<StoryGuideStepWithImages[]>(initial.steps.map((step) => ({ ...step })));
  const [caseBranch, setCaseBranch] = useState<TicketArmoredCaseBranch>(initial.ticketArmoredCaseBranch ?? "keep");
  const [endingBranch, setEndingBranch] = useState<TicketEnding>(initial.ticketEndingBranch ?? "Savior");
  const [caseGoals, setCaseGoals] = useState<NonNullable<StoryChapterEdit["ticketCaseGoals"]>>(initial.ticketCaseGoals ?? { keep: initial.steps.map((step) => ({ ...step })), prapor: [] });
  const [endingGoals, setEndingGoals] = useState<NonNullable<StoryChapterEdit["ticketEndingGoals"]>>(initial.ticketEndingGoals ?? Object.fromEntries(Object.entries(ticketEndings).map(([ending, route]) => [ending, route.steps.map((objective) => ({ objective, guide: route.premise, count: 1 }))])) as NonNullable<StoryChapterEdit["ticketEndingGoals"]>);
  const [commonGoals, setCommonGoals] = useState<StoryGuideStepWithImages[]>(initial.ticketCommonGoals ?? []);
  const [markImages, setMarkImages] = useState<string[]>([initial.mark ?? storyChapterMarks[chapter]].filter((value): value is string => !!value));
  const [markers, setMarkers] = useState<StoryChapterMapMarker[]>(initial.markers ?? []);
  const [maps, setMaps] = useState<MapOption[]>([]);
  const [markerMap, setMarkerMap] = useState("");
  const [existingMarkerSearch, setExistingMarkerSearch] = useState("");
  const [markerObjectiveIndex, setMarkerObjectiveIndex] = useState(0);
  const [existingMarkers, setExistingMarkers] = useState<StoryChapterMapMarker[]>([]);
  useEffect(() => {
    let cancelled = false;
    Promise.all([fetch("/maps/catalog.json"), fetch("/maps/regular.json"), fetch("/maps/quest-markers.json")]).then(async ([catalogResponse, mapsResponse, questMarkersResponse]) => {
      if (!catalogResponse.ok || !mapsResponse.ok || !questMarkersResponse.ok) return;
      const catalog = await catalogResponse.json() as MapCatalogEntry[];
      const payload = await mapsResponse.json();
      const questMarkerPayload = await questMarkersResponse.json() as { markers: QuestObjectiveMapMarker[] };
      const sourceMaps = Object.values((payload.data?.maps ?? payload) as Record<string, TarkovMap>).map((map) => ({ ...map, questMarkers: questMarkerPayload.markers.filter((marker) => marker.map === map.normalizedName) }));
      const options = toMapOptions(sourceMaps, catalog);
      const mapMarkers = sourceMaps.flatMap((map) => getMapMarkers(map).filter((marker): marker is MapMarker & { position: MapPosition } => !!marker.position).map((marker) => ({ id: crypto.randomUUID(), sourceMarkerId: `map:${marker.id}`, map: map.normalizedName, label: marker.label, position: marker.position })));
      let userPins: Record<string, MapMarker[]> = {};
      try { userPins = JSON.parse(localStorage.getItem(USER_QUEST_PINS_KEY) ?? "{}"); } catch { /* No saved user markers. */ }
      const savedMarkers = Object.entries(userPins).flatMap(([map, pins]) => pins.filter((pin) => pin.position).map((pin) => ({ id: crypto.randomUUID(), sourceMarkerId: `user:${pin.id}`, map, label: pin.label, position: pin.position! })));
      const uniqueMarkers = [...mapMarkers, ...savedMarkers].filter((marker, index, all) => all.findIndex((candidate) => candidate.map === marker.map && candidate.sourceMarkerId === marker.sourceMarkerId) === index);
      if (!cancelled) { setMaps(options); setMarkerMap((current) => current || options[0]?.normalizedName || ""); }
      if (!cancelled) setExistingMarkers(uniqueMarkers);
    }).catch((error) => console.error("Failed to load maps for story markers", error));
    return () => { cancelled = true; };
  }, []);
  const loadExistingStoryMarker = (marker: StoryChapterMapMarker) => {
    if (markers.some((entry) => entry.map === marker.map && entry.sourceMarkerId === marker.sourceMarkerId && (entry.objectiveIndex ?? 0) === markerObjectiveIndex)) return;
    setMarkers((current) => [...current, { ...marker, id: crypto.randomUUID(), objectiveIndex: markerObjectiveIndex }]);
  };
  const markerSteps = chapter === "The Ticket" ? [...(caseGoals[caseBranch] ?? []), ...(endingGoals[endingBranch] ?? []), ...commonGoals] : steps;
  const matchingExistingMarkers = existingMarkers.filter((marker) => marker.map === markerMap && marker.label.toLocaleLowerCase().includes(existingMarkerSearch.trim().toLocaleLowerCase()) && !markers.some((entry) => entry.map === marker.map && entry.sourceMarkerId === marker.sourceMarkerId && (entry.objectiveIndex ?? 0) === markerObjectiveIndex)).slice(0, 40);
  const updateGoal = (list: StoryGuideStepWithImages[], setter: (value: StoryGuideStepWithImages[]) => void, index: number, key: keyof StoryGuideStepWithImages, value: string | number | string[]) => setter(list.map((goal, i) => i === index ? { ...goal, [key]: value } : goal));
  const renderGoals = (title: string, list: StoryGuideStepWithImages[], setter: (value: StoryGuideStepWithImages[]) => void) => <fieldset className="story-chapter-step-editor"><legend>{title}</legend>{list.map((step, index) => <article key={index}><header><strong>목표 {index + 1}</strong><button type="button" onClick={() => setter(list.filter((_, i) => i !== index))}>삭제</button></header><label>목표<input value={step.objective} onChange={(event) => updateGoal(list, setter, index, "objective", event.target.value)} /></label><label>필요 횟수<input type="number" min="1" value={step.count ?? 1} onChange={(event) => updateGoal(list, setter, index, "count", Math.max(1, Math.floor(Number(event.target.value) || 1)))} /></label><label>공략<textarea value={step.guide} onChange={(event) => updateGoal(list, setter, index, "guide", event.target.value)} /></label><QuestImagePicker images={step.images ?? []} onChange={(images) => updateGoal(list, setter, index, "images", images)} maxImages={null} /></article>)}<button type="button" onClick={() => setter([...list, { objective: "", guide: "", count: 1 }])}>목표 추가</button></fieldset>;
  return <div className="quest-editor-backdrop"><form className="quest-editor story-chapter-editor" onSubmit={(event) => { event.preventDefault(); onSave({ description, mark: markImages[0], markers, steps: steps.filter((step) => step.objective.trim()), ticketArmoredCaseBranch: caseBranch, ticketEndingBranch: endingBranch, ticketCaseGoals: caseGoals, ticketEndingGoals: endingGoals, ticketCommonGoals: commonGoals }); }}>
    <h3>스토리 임무 편집 · {chapter}</h3>
    <label>챕터 설명<textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label>
    <QuestImagePicker images={markImages} onChange={(images) => setMarkImages(images.slice(-1))} maxImages={1} title="챕터 임무 마크" />
    <fieldset className="story-chapter-marker-editor"><legend>목표 지도 마커 연결</legend><p>목표 번호와 지도를 선택한 뒤 기존 마커 이름을 검색해 해당 목표에 연결합니다.</p>
      <label>목표 번호<select value={markerObjectiveIndex} onChange={(event) => setMarkerObjectiveIndex(Number(event.target.value))}>{markerSteps.map((step, index) => <option key={index} value={index}>목표 {index + 1} · {step.objective || "이름 없음"}</option>)}</select></label>
      <label>지도<select value={markerMap} onChange={(event) => setMarkerMap(event.target.value)}>{maps.map((map) => <option key={map.normalizedName} value={map.normalizedName}>{map.displayName}</option>)}</select></label>
      <div className="story-existing-marker-picker"><label>마커 이름<input value={existingMarkerSearch} onChange={(event) => setExistingMarkerSearch(event.target.value)} placeholder="선택한 지도에서 마커 검색" /></label><div>{existingMarkerSearch.trim() ? matchingExistingMarkers.map((marker) => <button type="button" key={`${marker.map}:${marker.sourceMarkerId}`} onClick={() => loadExistingStoryMarker(marker)}><span>{marker.label}</span><small>X {marker.position.x} · Z {marker.position.z} · 목표 {markerObjectiveIndex + 1}에 추가</small></button>) : <small>마커 이름을 입력해 기존 마커를 찾으세요.</small>}{existingMarkerSearch.trim() && !matchingExistingMarkers.length && <small>불러올 마커가 없거나 이미 이 목표에 연결되어 있습니다.</small>}</div></div>
      <ul>{markers.map((marker) => <li key={marker.id}><span>목표 {(marker.objectiveIndex ?? 0) + 1} · {maps.find((map) => map.normalizedName === marker.map)?.displayName ?? marker.map} · {marker.label} (X {marker.position.x}, Z {marker.position.z})</span><button type="button" onClick={() => setMarkers((current) => current.filter((entry) => entry.id !== marker.id))}>삭제</button></li>)}</ul>
    </fieldset>
    {chapter === "The Ticket" ? <><fieldset className="ticket-branch-selector"><legend>목표 분기 선택</legend><label>Armored case 분기<select value={caseBranch} onChange={(event) => setCaseBranch(event.target.value as TicketArmoredCaseBranch)}><option value="keep">Armored case 보유</option><option value="prapor">Armored case를 Prapor에게 전달</option></select></label><label>엔딩 분기<select value={endingBranch} onChange={(event) => setEndingBranch(event.target.value as TicketEnding)}>{Object.keys(ticketEndings).map((name) => <option key={name} value={name}>{name}</option>)}</select></label><p>선택한 Armored case 경로 목표가 먼저 표시되고, 엔딩 경로 목표가 그 아래 표시됩니다.</p></fieldset>{renderGoals("Armored case 분기 목표", caseGoals[caseBranch] ?? [], (value) => setCaseGoals((current) => ({ ...current, [caseBranch]: value })))}{renderGoals(`엔딩 분기 목표 · ${endingBranch}`, endingGoals[endingBranch] ?? [], (value) => setEndingGoals((current) => ({ ...current, [endingBranch]: value })))}{renderGoals("\uD130\uBBF8\uB110 \uC9C4\uC785 \uC774\uD6C4 \uACF5\uD1B5 \uBAA9\uD45C", commonGoals, setCommonGoals)}</> : <fieldset className="story-chapter-step-editor"><legend>스토리 임무 목표와 공략</legend>{steps.map((step, index) => <article key={index}><header><strong>목표 {index + 1}</strong><button type="button" onClick={() => { setSteps((current) => current.filter((_, stepIndex) => stepIndex !== index)); setMarkers((current) => current.filter((marker) => (marker.objectiveIndex ?? 0) !== index).map((marker) => (marker.objectiveIndex ?? 0) > index ? { ...marker, objectiveIndex: (marker.objectiveIndex ?? 0) - 1 } : marker)); }}>삭제</button></header><label>목표<input value={step.objective} onChange={(event) => setSteps((current) => current.map((entry, stepIndex) => stepIndex === index ? { ...entry, objective: event.target.value } : entry))} /></label><label>필요 횟수<input type="number" min="1" value={step.count ?? 1} onChange={(event) => setSteps((current) => current.map((entry, stepIndex) => stepIndex === index ? { ...entry, count: Math.max(1, Math.floor(Number(event.target.value) || 1)) } : entry))} /></label><label>공략<textarea value={step.guide} onChange={(event) => setSteps((current) => current.map((entry, stepIndex) => stepIndex === index ? { ...entry, guide: event.target.value } : entry))} /></label><QuestImagePicker images={step.images ?? []} onChange={(images) => setSteps((current) => current.map((entry, stepIndex) => stepIndex === index ? { ...entry, images } : entry))} maxImages={null} /></article>)}<button type="button" onClick={() => setSteps((current) => [...current, { objective: "", guide: "", count: 1 }])}>목표 추가</button></fieldset>}
    <footer><button type="button" onClick={onCancel}>취소</button><button type="submit">저장</button></footer>
  </form></div>;
}

function TicketEndingPanel({ ending, onChange, caseBranch, onCaseChange }: { ending: TicketEnding; onChange: (value: TicketEnding) => void; caseBranch: TicketArmoredCaseBranch; onCaseChange: (value: TicketArmoredCaseBranch) => void }) {
  const route = ticketEndings[ending];
  return <section className="ticket-ending-panel"><div className="ticket-ending-heading"><div><span className="eyebrow">ENDING ROUTE</span><h3>The Ticket · {ending}</h3></div><div className="ticket-ending-selectors"><label>{"\uC544\uBA38\uB4DC \uCF00\uC774\uC2A4 \uBD84\uAE30"}<select value={caseBranch} onChange={(event) => onCaseChange(event.target.value as TicketArmoredCaseBranch)}><option value="keep">{"\uBCF4\uC720"}</option><option value="prapor">{"\uD504\uB77C\uD37C\uC5D0\uAC8C \uC804\uB2EC"}</option></select></label><label>{"\uBAA9\uD45C \uC5D4\uB529"}<select value={ending} onChange={(event) => onChange(event.target.value as TicketEnding)}>{Object.keys(ticketEndings).map((name) => <option key={name} value={name}>{name}</option>)}</select></label></div></div><p>{route.premise}</p><ol>{route.steps.map((step) => <li key={step}>{step}</li>)}</ol><div className="ticket-ending-achievement"><strong>{"\uAD00\uB828 \uC5C5\uC801"}</strong><span>{route.achievement}</span></div><p className="ticket-ending-warning">{"\uBD84\uAE30 \uC8FC\uC758"}: {route.lockouts}</p></section>;
}
type QuestEditorModalProps = { quest: QuestRecord; quests: QuestRecord[]; mode: GameMode; itemNames: Record<string, string>; itemSearchNames: Record<string, string>; onCancel: () => void; onSave: (edit: Partial<QuestRecord>) => void };
function QuestImagePicker({ images, onChange, maxImages = 10, title = "퀘스트 이미지" }: { images: string[]; onChange: (images: string[]) => void; maxImages?: number | null; title?: string }) {
  const [error, setError] = useState("");
  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError("");
    const next = [...images];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) { setError("이미지 파일만 추가할 수 있습니다."); continue; }
      if (file.size > 15 * 1024 * 1024) { setError("이미지는 파일당 15MB 이하로 선택해 주세요."); continue; }
      if (maxImages != null && next.length >= maxImages) { setError(`이미지는 최대 ${maxImages}장까지 추가할 수 있습니다.`); break; }
      try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("이미지를 처리할 수 없습니다.");
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/webp", 0.82);
        bitmap.close();
        next.push(dataUrl);
      } catch { setError(`${file.name} 파일을 읽지 못했습니다.`); }
    }
    onChange(next);
  };
  return <section className="quest-image-editor"><div className="quest-image-editor-heading"><strong>{title}</strong><span>{maxImages == null ? `${images.length}장` : `${images.length}/${maxImages}`}</span></div><label className="quest-image-upload">이미지 추가<input type="file" accept="image/*" multiple disabled={maxImages != null && images.length >= maxImages} onChange={(event) => { void addFiles(event.currentTarget.files); event.currentTarget.value = ""; }} /></label>{error && <small role="alert">{error}</small>}{!!images.length && <div className="quest-image-editor-grid">{images.map((image, index) => <figure key={`${index}-${image.slice(0, 32)}`}><img src={image} alt={`퀘스트 이미지 ${index + 1}`} /><button type="button" onClick={() => onChange(images.filter((_, imageIndex) => imageIndex !== index))}>삭제</button></figure>)}</div>}<small>{maxImages == null ? "이미지 장수 제한 없음 · " : `최대 ${maxImages}장 · `}이미지는 자동 축소해 이 기기에 저장합니다. 파일당 15MB까지 추가할 수 있습니다.</small></section>;
}

type QuestChainManagerModalProps = { trader: string; quests: QuestRecord[]; onClose: () => void; onSave: (changes: Record<number, Partial<QuestRecord>>) => void };
type QuestCategoryManagerModalProps = { trader: string; quests: QuestRecord[]; onClose: () => void; onSave: (changes: Record<number, Partial<QuestRecord>>) => void };
function QuestCategoryManagerModal({ trader, quests, onClose, onSave }: QuestCategoryManagerModalProps) {
  const traderQuests = quests.filter((quest) => getQuestTrader(quest) === trader);
  const [category, setCategory] = useState<1 | 2 | 3 | 4 | "major" | "main">(1);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const visibleQuests = traderQuests.filter((quest) => (quest.title + " " + quest.titleKo + " " + getQuestTitle(quest)).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const save = () => {
    if (!selectedIds.length) return;
    onSave(Object.fromEntries(selectedIds.map((id) => [id, { manualQuestCategory: category }])));
  };
  return <div className="quest-chain-manager-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="quest-chain-manager" role="dialog" aria-modal="true" aria-labelledby="quest-category-manager-title"><header><div><span className="eyebrow">{toKoreanTrader(trader)}</span><h2 id="quest-category-manager-title">임무 분류 편집</h2></div><button type="button" className="quest-chain-manager-close" onClick={onClose}>×</button></header><div className="quest-chain-manager-editor"><label>분류<select value={category} onChange={(event) => setCategory(event.target.value === "major" ? "major" : event.target.value === "main" ? "main" : Number(event.target.value) as 1 | 2 | 3 | 4)}><option value="1">LL1</option><option value="2">LL2</option><option value="3">LL3</option><option value="4">LL4</option><option value="major">주요 임무</option><option value="main">스토리 임무</option></select></label><label>퀘스트 이름 검색 (영문/한글)<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="퀘스트 이름 입력" /></label><div className="quest-chain-manager-members">{visibleQuests.map((quest) => <label key={quest.id}><input type="checkbox" checked={selectedIds.includes(quest.id)} onChange={(event) => setSelectedIds((current) => event.target.checked ? [...new Set([...current, quest.id])] : current.filter((id) => id !== quest.id))} /><span>{getQuestTitle(quest)}</span><small>{quest.title}</small></label>)}{!visibleQuests.length && <small>검색 결과가 없습니다.</small>}</div><small>{selectedIds.length}개 선택됨</small></div><footer><span /><button type="button" onClick={onClose}>취소</button><button type="button" className="primary" disabled={!selectedIds.length} onClick={save}>선택한 퀘스트 분류 적용</button></footer></section></div>;
}
function QuestChainManagerModal({ trader, quests, onClose, onSave }: QuestChainManagerModalProps) {
  const traderQuests = quests.filter((quest) => getQuestTrader(quest) === trader);
  const groups = groupRelatedQuestChains(traderQuests, quests).filter((entry): entry is Extract<QuestListEntry, { type: "chain" }> => entry.type === "chain");
  const [activeGroupId, setActiveGroupId] = useState(groups[0]?.id ?? "new");
  const activeGroup = groups.find((group) => group.id === activeGroupId);
  const [groupName, setGroupName] = useState(activeGroup?.title ?? "");
  const [memberIds, setMemberIds] = useState<number[]>(activeGroup?.quests.map((quest) => quest.id) ?? []);
  const [groupMajor, setGroupMajor] = useState(activeGroup?.quests.length ? activeGroup.quests.every((quest) => quest.manualQuestCategory === "major") : false);
  const [search, setSearch] = useState("");
  const editingExisting = !!activeGroup;
  const visibleQuests = traderQuests.filter((quest) => `${quest.title} ${getQuestTitle(quest)}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const selectGroup = (group: Extract<QuestListEntry, { type: "chain" }>) => { setActiveGroupId(group.id); setGroupName(group.title); setMemberIds(group.quests.map((quest) => quest.id)); setGroupMajor(group.quests.every((quest) => quest.manualQuestCategory === "major")); };
  const startNewGroup = () => { setActiveGroupId("new"); setGroupName(""); setMemberIds([]); setGroupMajor(false); };
  const save = () => {
    const name = groupName.trim();
    if (!name || memberIds.length < 2) return;
    const changes: Record<number, Partial<QuestRecord>> = {};
    for (const id of activeGroup?.quests.map((quest) => quest.id) ?? []) {
      if (!memberIds.includes(id)) changes[id] = { manualQuestChain: undefined, manualQuestChainTrader: undefined, manualQuestChainDisabled: true };
    }
    for (const id of memberIds) changes[id] = { manualQuestChain: name, manualQuestChainTrader: trader, manualQuestChainDisabled: false, manualQuestCategory: groupMajor ? "major" : undefined };
    onSave(changes);
  };
  const removeGroup = () => {
    if (!activeGroup) return;
    const changes = Object.fromEntries(activeGroup.quests.map((quest) => [quest.id, { manualQuestChain: undefined, manualQuestChainTrader: undefined, manualQuestChainDisabled: true }])) as Record<number, Partial<QuestRecord>>;
    onSave(changes);
  };
  return <div className="quest-chain-manager-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="quest-chain-manager" role="dialog" aria-modal="true" aria-labelledby="quest-chain-manager-title"><header><div><span className="eyebrow">{toKoreanTrader(trader)}</span><h2 id="quest-chain-manager-title">{"\uC5F0\uACC4 \uADF8\uB8F9 \uAD00\uB9AC"}</h2></div><button type="button" className="quest-chain-manager-close" onClick={onClose}>×</button></header><div className="quest-chain-manager-body"><nav aria-label={"\uC5F0\uACC4 \uADF8\uB8F9 \uBAA9\uB85D"}>{groups.map((group) => <button type="button" key={group.id} className={activeGroupId === group.id ? "active" : ""} onClick={() => selectGroup(group)}><span>{group.title}</span><small>{group.quests.length}{"\uAC1C \uD018\uC2A4\uD2B8"}</small></button>)}<button type="button" className={activeGroupId === "new" ? "active" : ""} onClick={startNewGroup}>+ {"\uADF8\uB8F9 \uC0DD\uC131"}</button>{!groups.length && <small>{"\uC544\uC9C1 \uC5F0\uACC4 \uADF8\uB8F9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4."}</small>}</nav><div className="quest-chain-manager-editor"><label>{"\uADF8\uB8F9 \uC774\uB984"}<input value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="예: Punisher" /></label><label>{"\uD018\uC2A4\uD2B8 \uAC80\uC0C9"}<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="영문/한글 퀘스트명" /></label><label className="quest-chain-major-toggle"><input type="checkbox" checked={groupMajor} onChange={(event) => setGroupMajor(event.target.checked)} />그룹 전체를 주요 임무로 설정</label><div className="quest-chain-manager-members">{visibleQuests.map((quest) => <label key={quest.id}><input type="checkbox" checked={memberIds.includes(quest.id)} onChange={(event) => setMemberIds((current) => event.target.checked ? [...new Set([...current, quest.id])] : current.filter((id) => id !== quest.id))} /><span>{getQuestTitle(quest)}</span><small>{quest.title}</small></label>)}{!visibleQuests.length && <small>{"\uAC80\uC0C9 \uACB0\uACFC\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4."}</small>}</div><small>{"\uADF8\uB8F9\uC744 \uC800\uC7A5\uD558\uB824\uBA74 \uD018\uC2A4\uD2B8\uB97C 2\uAC1C \uC774\uC0C1 \uC120\uD0DD\uD558\uC138\uC694."} · {memberIds.length}{"\uAC1C \uC120\uD0DD"}</small></div></div><footer>{editingExisting && <button type="button" className="danger" onClick={removeGroup}>{"\uADF8\uB8F9 \uC0AD\uC81C"}</button>}<span /> <button type="button" onClick={onClose}>취소</button><button type="button" className="primary" disabled={!groupName.trim() || memberIds.length < 2} onClick={save}>{"\uC800\uC7A5"}</button></footer></section></div>;
}

function QuestEditorModal({ quest, quests, mode, itemNames, itemSearchNames, onCancel, onSave }: QuestEditorModalProps) {
  const modeKey = mode === "PVE" ? "pve" : "pvp";
  const variants = questAccessData.modes[modeKey][questWikiPage(quest)] ?? [];
  const variant = variants.find((entry) => entry.enforceRequirements) ?? variants[0];
  const initialAccess = quest.customAccess?.enabled ? quest.customAccess : null;
  const initialTrader = initialAccess?.trader || quest.wikiTrader || quest.trader || "Other";
  const traderRequirement = variant?.traderRequirements.find((entry) => entry.trader === initialTrader && entry.type === "level");
  const reputationRequirement = variant?.traderRequirements.find((entry) => entry.trader === initialTrader && entry.type === "reputation");
  const countRequirement = variant?.taskCountRequirements?.find((entry) => entry.trader === initialTrader);
  const prerequisiteTitles = initialAccess?.prerequisiteQuestTitles ?? countRequirement?.tasks.map((entry) => entry.title) ?? prerequisiteGroups(getQuestPrerequisites(quest), quests).flatMap((group) => group.map((id) => quests.find((entry) => entry.id === id)?.title ?? ""));
  const initialTraderRequirements = initialAccess?.traderRequirements ?? [{ trader: initialTrader, loyaltyLevel: initialAccess?.loyaltyLevel ?? countRequirement?.level ?? traderRequirement?.value ?? explicitTraderLevel(quest) ?? 0, minimumReputation: initialAccess?.minimumReputation ?? (reputationRequirement?.value ?? null) }];
  const initialObjectives = (quest.objectivesKo?.length ? quest.objectivesKo : getQuestSections(quest.content).find((section) => section.title.toLowerCase() === "objectives")?.text.split(/\r?\n/) ?? []).map((line) => line.trim()).filter(Boolean);
  const [title, setTitle] = useState(quest.title);
  const [titleKo, setTitleKo] = useState(quest.titleKo);
  const [manualQuestChain, setManualQuestChain] = useState(quest.manualQuestChain ?? "");
  const [images, setImages] = useState<string[]>(quest.images ?? []);
  const [manualQuestCategory, setManualQuestCategory] = useState<"auto" | 1 | 2 | 3 | 4 | "major" | "main">(quest.manualQuestCategory ?? "auto");
  const [trader, setTrader] = useState(initialTrader);
  const [accessEnabled, setAccessEnabled] = useState(true);
  const [playerLevel, setPlayerLevel] = useState(initialAccess?.playerLevel ?? variant?.playerLevel ?? 0);
  const [prerequisiteQuestTitles, setPrerequisiteQuestTitles] = useState(prerequisiteTitles.join("\n"));
  const [prerequisiteSearch, setPrerequisiteSearch] = useState("");
  const [prerequisiteQuestCount, setPrerequisiteQuestCount] = useState(initialAccess?.prerequisiteQuestCount ?? countRequirement?.count ?? prerequisiteGroups(getQuestPrerequisites(quest), quests).length);
  const [traderRequirements, setTraderRequirements] = useState<QuestCustomTraderRequirement[]>(initialTraderRequirements.map((entry) => ({ ...entry })));
  const sectionText = (sectionName: string) => getQuestSections(quest.content).find((section) => section.title.toLowerCase() === sectionName.toLowerCase())?.text ?? "";
  const [dialogue, setDialogue] = useState(quest.sectionsKo?.find((section) => section.title.toLowerCase() === "dialogue")?.text ?? sectionText("Dialogue"));
  const [objectives, setObjectives] = useState(initialObjectives.join("\n"));
  const [objectiveCounts, setObjectiveCounts] = useState(initialObjectives.map((objective, index) => Math.max(1, quest.objectiveCounts?.[index] ?? inferObjectiveTotal(objective))));
  const [rewards, setRewards] = useState(quest.sectionsKo?.find((section) => section.title.toLowerCase() === "rewards")?.text ?? sectionText("Rewards"));
  const [rewardItemSearch, setRewardItemSearch] = useState("");
  const [selectedRewardItem, setSelectedRewardItem] = useState("");
  const [rewardQuantity, setRewardQuantity] = useState(1);
  const [unlockItemSearch, setUnlockItemSearch] = useState("");
  const [unlockType, setUnlockType] = useState<"buy" | "barter" | "craft">("buy");
  const [unlockTrader, setUnlockTrader] = useState("Prapor");
  const [unlockTraderLevel, setUnlockTraderLevel] = useState(1);
  const [unlockStation, setUnlockStation] = useState("workbench");
  const [unlockStationLevel, setUnlockStationLevel] = useState(1);
  const [linkedMarkers, setLinkedMarkers] = useState(quest.linkedMarkers ?? []);
  const initialSubmitGroups = quest.customSubmitGroups ?? questSubmitData.modes[modeKey].find((entry) => entry.questId === quest.id)?.groups.filter((group) => group.type === "giveItem") ?? [];
  const [submitGroups, setSubmitGroups] = useState<QuestSubmitGroup[]>(initialSubmitGroups.map((group) => ({ ...group, items: [...group.items] })));
  const [submitSearches, setSubmitSearches] = useState<Record<number, string>>({});
  const [mutuallyExclusiveQuestIds, setMutuallyExclusiveQuestIds] = useState<number[]>(() => [...new Set([...(quest.mutuallyExclusiveQuestIds ?? []), ...quests.filter((candidate) => candidate.mutuallyExclusiveQuestIds?.includes(quest.id)).map((candidate) => candidate.id)])]);
  const [failureCondition, setFailureCondition] = useState(() => quest.failureCondition ?? getQuestFailureCondition(quest));
  const [resetObjectiveProgressOnFail, setResetObjectiveProgressOnFail] = useState(() => quest.resetObjectiveProgressOnFail ?? /\b(?:reset|restart)\b/i.test(getQuestFailureCondition(quest)));
  const [autoFailSearch, setAutoFailSearch] = useState("");
  const [mapName, setMapName] = useState(quest.linkedMarkers?.[0]?.map ?? "");
  const [markerSearch, setMarkerSearch] = useState("");
  const [maps, setMaps] = useState<MapOption[]>([]);
  const [mapsLoading, setMapsLoading] = useState(false);
  const [mapsLoaded, setMapsLoaded] = useState(false);
  const [mapsError, setMapsError] = useState(false);
  const [markerRevision, setMarkerRevision] = useState(0);

  const hasMarkerSearch = markerSearch.trim().length >= 2;
  useEffect(() => {
    if (!hasMarkerSearch || mapsLoaded || mapsLoading || mapsError) return;
    setMapsLoading(true);
    Promise.all([fetch("/maps/catalog.json"), fetch("/maps/regular.json")]).then(async ([catalogResponse, mapsResponse]) => {
      if (!catalogResponse.ok || !mapsResponse.ok) throw new Error("Map data unavailable");
      const catalog = await catalogResponse.json() as MapCatalogEntry[];
      const cachedPayload = await mapsResponse.json();
      const mapOptions = toMapOptions(Object.values((cachedPayload.data?.maps ?? cachedPayload) as Record<string, TarkovMap>), catalog);
      setMaps(mapOptions);
      const preferred = quest.linkedMarkers?.[0]?.map ?? mapOptions.find((item) => questMatchesMap(quest, item))?.normalizedName ?? mapOptions[0]?.normalizedName ?? "";
      setMapName((current) => current || preferred);
      setMapsLoaded(true);
    }).catch((reason) => { console.warn("Could not load quest editor map markers", reason); setMapsError(true); }).finally(() => setMapsLoading(false));
  }, [hasMarkerSearch, mapsLoaded, mapsLoading, mapsError, quest]);

  const selectedMap = maps.find((item) => item.normalizedName === mapName);
  const availableMarkers = useMemo(() => {
    if (!selectedMap || !hasMarkerSearch) return [];
    let userPins: Record<string, MapMarker[]> = {};
    let overrides: Record<string, Record<string, string>> = {};
    try { userPins = JSON.parse(localStorage.getItem(USER_QUEST_PINS_KEY) ?? "{}"); } catch { /* Ignore invalid saved pins. */ }
    try { overrides = JSON.parse(localStorage.getItem("fieldnote.mapMarkerLabels") ?? "{}"); } catch { /* Ignore invalid saved labels. */ }
    return [...getMapMarkers(selectedMap).map((marker) => ({ ...marker, label: overrides[mapName]?.[marker.id] ?? marker.label })), ...(userPins[mapName] ?? [])];
  }, [selectedMap, mapName, hasMarkerSearch, markerRevision]);
  const matchingMarkers = useMemo(() => availableMarkers.filter((marker) => `${marker.label} ${marker.searchText ?? ""}`.toLocaleLowerCase().includes(markerSearch.trim().toLocaleLowerCase())), [availableMarkers, markerSearch]);
  const toggleMarker = (marker: MapMarker) => {
    if (linkedMarkers.some((entry) => entry.map === mapName && entry.markerId === marker.id)) {
      setLinkedMarkers((current) => current.filter((entry) => entry.map !== mapName || entry.markerId !== marker.id));
      return;
    }
    if (marker.category === "userQuest") { setLinkedMarkers((current) => [...current, { map: mapName, markerId: marker.id }]); return; }
    let pins: Record<string, MapMarker[]> = {};
    try { pins = JSON.parse(localStorage.getItem(USER_QUEST_PINS_KEY) ?? "{}"); } catch { /* Start with an empty pin collection. */ }
    const duplicate: MapMarker = { ...marker, id: `user-quest:${crypto.randomUUID()}`, groupId: undefined, category: "userQuest", searchText: `${marker.searchText ?? ""} ${marker.label}` };
    localStorage.setItem(USER_QUEST_PINS_KEY, JSON.stringify({ ...pins, [mapName]: [...(pins[mapName] ?? []), duplicate] }));
    setMarkerRevision((revision) => revision + 1);
    setLinkedMarkers((current) => [...current, { map: mapName, markerId: duplicate.id }]);
  };
  const updateObjectives = (value: string) => {
    const rows = value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    setObjectives(value);
    setObjectiveCounts((current) => rows.map((row, index) => current[index] ?? inferObjectiveTotal(row)));
  };
  const normalizedQuestSearch = (value: string) => value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const selectedPrerequisites = prerequisiteQuestTitles.split(/\r?\n/).map((title) => title.trim()).filter(Boolean);
  const prerequisiteResults = useMemo(() => {
    const search = normalizedQuestSearch(prerequisiteSearch);
    if (search.length < 2) return [];
    const selectedKeys = new Set(selectedPrerequisites.map(normalizedQuestSearch));
    return quests.filter((candidate) => candidate.id !== quest.id
      && !selectedKeys.has(normalizedQuestSearch(candidate.title))
      && !selectedKeys.has(normalizedQuestSearch(candidate.titleKo))
      && [candidate.title, candidate.titleKo, questWikiPage(candidate)].some((value) => normalizedQuestSearch(value).includes(search)))
      .slice(0, 20);
  }, [quests, quest, prerequisiteSearch, prerequisiteQuestTitles]);
  const autoFailResults = useMemo(() => {
    const search = normalizedQuestSearch(autoFailSearch);
    if (search.length < 2) return [];
    return quests.filter((candidate) => candidate.id !== quest.id && !mutuallyExclusiveQuestIds.includes(candidate.id)
      && normalizedQuestSearch(`${candidate.title} ${candidate.titleKo}`).includes(search)).slice(0, 20);
  }, [quests, quest.id, autoFailSearch, mutuallyExclusiveQuestIds]);
  const addPrerequisite = (candidate: QuestRecord) => {
    if (selectedPrerequisites.some((title) => normalizedQuestSearch(title) === normalizedQuestSearch(candidate.title))) return;
    setPrerequisiteQuestTitles([...selectedPrerequisites, candidate.title].join("\n"));
    setPrerequisiteSearch("");
  };
  const submitItemSearchResults = (query: string) => {
    const normalized = query.trim().toLocaleLowerCase();
    if (normalized.length < 2) return [] as [string, string][];
    return Object.entries(itemNames).filter(([id, name]) => `${name} ${itemSearchNames[id] ?? ""} ${id}`.toLocaleLowerCase().includes(normalized)).slice(0, 12);
  };
  const appendRewardItem = (itemId: string, unlock = false) => { const itemName = itemNames[itemId] ?? itemId; const unlockLabel = unlockType === "buy" ? "\uAD6C\uB9E4" : unlockType === "barter" ? "\uAD50\uD658" : "\uC81C\uC791"; const unlockCondition = unlockType === "craft" ? ` (${questUnlockStations.find(([id]) => id === unlockStation)?.[1] ?? unlockStation} Lv${unlockStationLevel})` : ` (${traderNamesKo[unlockTrader] ?? unlockTrader} LL${unlockTraderLevel})`; const rewardLine = unlock ? `${unlockLabel} \uD574\uAE08: ${itemName}${unlockCondition}` : `${Math.max(1, Math.floor(rewardQuantity || 1))}\u00D7 ${itemName}`; setRewards((current) => [...current.split(/\r?\n/).filter(Boolean), rewardLine].join("\n")); if (unlock) setUnlockItemSearch(""); else { setRewardItemSearch(""); setSelectedRewardItem(""); setRewardQuantity(1); } };
  const addSubmitItem = (groupIndex: number, itemId: string) => {
    setSubmitGroups((current) => current.map((group, index) => index === groupIndex && !group.items.includes(itemId) ? { ...group, items: [...group.items, itemId] } : group));
    setSubmitSearches((current) => ({ ...current, [groupIndex]: "" }));
  };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const objectiveRows = objectives.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const cleanTraderRequirements = traderRequirements.map((entry) => ({ trader: entry.trader, loyaltyLevel: Math.max(0, Math.min(4, Math.floor(entry.loyaltyLevel || 0))), minimumReputation: entry.minimumReputation != null && Number.isFinite(entry.minimumReputation) ? entry.minimumReputation : null })).filter((entry) => entry.trader && (entry.loyaltyLevel > 0 || entry.minimumReputation != null));
    const customAccess: QuestCustomAccess = { enabled: accessEnabled, trader, playerLevel: Math.max(0, Math.floor(playerLevel || 0)), loyaltyLevel: 0, minimumReputation: null, traderRequirements: cleanTraderRequirements, prerequisiteQuestTitles: selectedPrerequisites, prerequisiteQuestCount: Math.max(0, Math.floor(prerequisiteQuestCount || 0)) };
    const sectionsKo = [...(quest.sectionsKo ?? []).filter((section) => !["dialogue", "rewards"].includes(section.title.toLowerCase())), { title: "Dialogue", titleKo: "대화", text: dialogue.trim(), translationSource: "사용자 편집" }, { title: "Rewards", titleKo: "보상", text: rewards.trim(), translationSource: "사용자 편집" }];
    onSave({ manualQuestCategory: manualQuestCategory === "auto" ? undefined : manualQuestCategory, manualQuestChain: manualQuestChain.trim() || undefined, title: title.trim() || quest.title, titleKo: titleKo.trim() || title.trim() || quest.titleKo, images, trader, wikiTrader: trader, customAccess, map: linkedMarkers[0]?.map ?? quest.map, linkedMarkers, sectionsKo, objectivesKo: objectiveRows, objectiveCounts: objectiveRows.map((_, index) => Math.max(1, Math.floor(objectiveCounts[index] || 1))), customSubmitGroups: submitGroups.map((group) => ({ ...group, type: "giveItem", count: Math.max(1, Math.floor(group.count || 1)), items: [...new Set(group.items.map((item) => item.trim()).filter(Boolean))] })).filter((group) => group.items.length > 0), mutuallyExclusiveQuestIds: [...new Set(mutuallyExclusiveQuestIds)], failureCondition: failureCondition.trim(), resetObjectiveProgressOnFail });
  };
  return <div className="quest-editor-backdrop"><form className="quest-editor" onSubmit={submit}><h3>퀘스트 편집</h3><label>영문 퀘스트명<input value={title} onChange={(event) => setTitle(event.target.value)} /></label><label>한글 퀘스트명<input value={titleKo} onChange={(event) => setTitleKo(event.target.value)} /></label><label>임무 분류<select value={manualQuestCategory} onChange={(event) => setManualQuestCategory(event.target.value === "auto" ? "auto" : event.target.value === "major" ? "major" : event.target.value === "main" ? "main" : Number(event.target.value) as 1 | 2 | 3 | 4)}><option value="auto">자동 분류</option><option value="1">LL1</option><option value="2">LL2</option><option value="3">LL3</option><option value="4">LL4</option><option value="major">주요 임무</option><option value="main">스토리 임무</option></select></label><fieldset className="quest-manual-chain-editor"><legend>{"\uC5F0\uACC4 \uD018\uC2A4\uD2B8 \uBB36\uC74C"}</legend><label>{"\uBB36\uC74C \uC774\uB984"}<input value={manualQuestChain} onChange={(event) => setManualQuestChain(event.target.value)} list="quest-chain-name-options" placeholder={"\uC608: Punisher"} /></label><datalist id="quest-chain-name-options">{[...new Set([...quests.map((entry) => entry.manualQuestChain?.trim()).filter((value): value is string => !!value), ...groupRelatedQuestChains(quests, quests).filter((entry): entry is Extract<QuestListEntry, { type: "chain" }> => entry.type === "chain").map((entry) => entry.title)])].map((name) => <option key={name} value={name} />)}</datalist><small>{"\uAC19\uC740 \uC774\uB984\uC744 \uC9C0\uC815\uD55C \uD018\uC2A4\uD2B8\uB294 \uD558\uB098\uC758 \uD1A0\uAE00\uC5D0 \uBB36\uC5EC \uD45C\uC2DC\uB429\uB2C8\uB2E4. \uC774\uBBF8 \uC790\uB3D9 \uC5F0\uACC4\uB41C \uD018\uC2A4\uD2B8\uC640 \uBB36\uC73C\uB824\uBA74 \uC5F0\uACC4 \uD1A0\uAE00\uC758 \uC774\uB984\uC744 \uC801\uC73C\uC138\uC694."}</small></fieldset><QuestImagePicker images={images} onChange={setImages} /><label>대화<textarea value={dialogue} onChange={(event) => setDialogue(event.target.value)} /></label><label>목표 (한 줄에 하나씩)<textarea value={objectives} onChange={(event) => updateObjectives(event.target.value)} /></label><fieldset className="quest-objective-count-editor"><legend>목표별 필요 체크 수</legend><div className="quest-objective-count-list">{objectives.split(/\r?\n/).map((objective, index) => objective.trim() ? <label key={`${index}-${objective}`}>목표 {index + 1}: {objective}<input type="number" min="1" value={objectiveCounts[index] ?? inferObjectiveTotal(objective)} onChange={(event) => setObjectiveCounts((current) => current.map((count, countIndex) => countIndex === index ? Math.max(1, Math.floor(Number(event.target.value) || 1)) : count))} /></label> : null)}</div></fieldset><label>보상<textarea value={rewards} onChange={(event) => setRewards(event.target.value)} /></label><div className="quest-reward-item-tools"><label>아이템 보상 검색<input value={rewardItemSearch} onChange={(event) => { setRewardItemSearch(event.target.value); setSelectedRewardItem(""); }} placeholder="아이템 한글/영문명 검색" /></label>{rewardItemSearch.trim().length >= 2 && <div className="quest-reward-item-results">{submitItemSearchResults(rewardItemSearch).map(([itemId, itemName]) => <button type="button" key={`reward-${itemId}`} className={selectedRewardItem === itemId ? "selected" : ""} onClick={() => setSelectedRewardItem(itemId)}>{itemName}<small>{itemId}</small></button>)}</div>}{selectedRewardItem && <div className="quest-reward-item-add"><strong>{itemNames[selectedRewardItem] ?? selectedRewardItem}</strong><label>수량<input type="number" min="1" step="1" value={rewardQuantity} onChange={(event) => setRewardQuantity(Math.max(1, Math.floor(Number(event.target.value) || 1)))} /></label><button type="button" onClick={() => appendRewardItem(selectedRewardItem)}>보상 추가</button></div>}<label>아이템 해금 유형<select value={unlockType} onChange={(event) => setUnlockType(event.target.value as typeof unlockType)}><option value="buy">구매 해금</option><option value="barter">교환 해금</option><option value="craft">제작 해금</option></select></label>{unlockType === "craft" ? <><label>시설<select value={unlockStation} onChange={(event) => setUnlockStation(event.target.value)}>{questUnlockStations.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label><label>시설 레벨<select value={unlockStationLevel} onChange={(event) => setUnlockStationLevel(Number(event.target.value))}>{[1, 2, 3].map((level) => <option key={level} value={level}>{level}</option>)}</select></label></> : <><label>상인<select value={unlockTrader} onChange={(event) => setUnlockTrader(event.target.value)}>{questTraders.map((name) => <option key={name} value={name}>{traderNamesKo[name] ?? name}</option>)}</select></label><label>상인 평판 등급<select value={unlockTraderLevel} onChange={(event) => setUnlockTraderLevel(Number(event.target.value))}>{[1, 2, 3, 4].map((level) => <option key={level} value={level}>LL{level}</option>)}</select></label></>}<label>아이템 해금 추가<input value={unlockItemSearch} onChange={(event) => setUnlockItemSearch(event.target.value)} placeholder="해금할 아이템 한글/영문명 검색" /></label>{unlockItemSearch.trim().length >= 2 && <div className="quest-reward-item-results">{submitItemSearchResults(unlockItemSearch).map(([itemId, itemName]) => <button type="button" key={`unlock-${itemId}`} onClick={() => appendRewardItem(itemId, true)}>{itemName}<small>{itemId}</small></button>)}</div>}</div><fieldset className="quest-submit-editor"><legend>아이템 제출 체크 항목</legend><p className="quest-submit-editor-help">제출 체크마다 그룹을 하나씩 추가하세요. 각 그룹은 별도 체크 항목이며, 그룹 안의 아이템들은 제출 가능한 대체 선택지입니다.</p>{submitGroups.map((group, index) => <article className="quest-submit-editor-group" key={index}><header><div><strong>제출 체크 {index + 1}</strong><small>이 체크에서 제출할 아이템 선택지</small></div><button type="button" onClick={() => setSubmitGroups((current) => current.filter((_, groupIndex) => groupIndex !== index))}>그룹 삭제</button></header><label>그룹 이름<input value={group.label ?? ""} onChange={(event) => setSubmitGroups((current) => current.map((entry, groupIndex) => groupIndex === index ? { ...entry, label: event.target.value } : entry))} /></label><div className="quest-submit-editor-options"><label>제출 수량<input type="number" min="1" value={group.count} onChange={(event) => setSubmitGroups((current) => current.map((entry, groupIndex) => groupIndex === index ? { ...entry, count: Math.max(1, Number(event.target.value) || 1) } : entry))} /></label><label><input type="checkbox" checked={group.foundInRaid} onChange={(event) => setSubmitGroups((current) => current.map((entry, groupIndex) => groupIndex === index ? { ...entry, foundInRaid: event.target.checked } : entry))} />인레이드 필요</label><label><input type="checkbox" checked={group.optional} onChange={(event) => setSubmitGroups((current) => current.map((entry, groupIndex) => groupIndex === index ? { ...entry, optional: event.target.checked } : entry))} />선택 항목</label></div><label className="quest-submit-search-label">아이템명 검색<input value={submitSearches[index] ?? ""} onChange={(event) => setSubmitSearches((current) => ({ ...current, [index]: event.target.value }))} placeholder="한글/영문 이름으로 검색" /></label>{(submitSearches[index] ?? "").trim().length >= 2 && <div className="quest-submit-item-search-results">{submitItemSearchResults(submitSearches[index] ?? "").filter(([itemId]) => !group.items.includes(itemId)).map(([itemId, itemName]) => <button type="button" key={itemId} onClick={() => addSubmitItem(index, itemId)}><span>{itemName}</span><small>{itemId}</small></button>)}{!submitItemSearchResults(submitSearches[index] ?? "").filter(([itemId]) => !group.items.includes(itemId)).length && <small>추가할 수 있는 검색 결과가 없습니다.</small>}</div>}<div className="quest-submit-selected-items"><strong>선택한 아이템 · {group.items.length}종</strong>{group.items.length ? group.items.map((itemId) => <div key={itemId}><span>{itemNames[itemId] ?? itemId}</span><small>{itemId}</small><button type="button" aria-label={`${itemNames[itemId] ?? itemId} 제거`} onClick={() => setSubmitGroups((current) => current.map((entry, groupIndex) => groupIndex === index ? { ...entry, items: entry.items.filter((value) => value !== itemId) } : entry))}>제거</button></div>) : <small>아이템 이름을 검색해 추가하세요.</small>}</div></article>)}<button type="button" onClick={() => setSubmitGroups((current) => [...current, { type: "giveItem", count: 1, optional: false, foundInRaid: false, items: [] }])}>제출 그룹 추가</button></fieldset><fieldset className="quest-marker-editor"><legend>목표 마커 연결</legend><label>마커 검색 (2자 이상 입력 시 불러옵니다)<input value={markerSearch} onChange={(event) => setMarkerSearch(event.target.value)} placeholder="마커명 검색" /></label>{mapsLoaded && <label>맵<select value={mapName} onChange={(event) => setMapName(event.target.value)}>{maps.map((map) => <option key={map.normalizedName} value={map.normalizedName}>{map.displayName}</option>)}</select></label>}<div className="quest-editor-marker-list">{mapsLoading ? <small>맵과 마커를 불러오는 중입니다…</small> : mapsError ? <small>맵 마커 데이터를 불러오지 못했습니다.</small> : markerSearch.trim().length < 2 ? <small>마커를 찾으려면 검색어를 2자 이상 입력하세요.</small> : matchingMarkers.map((marker) => { const checked = linkedMarkers.some((entry) => entry.map === mapName && entry.markerId === marker.id); return <label className="quest-editor-marker-option" key={marker.id}><input type="checkbox" checked={checked} onChange={() => toggleMarker(marker)} /><span>{marker.label}</span><small>{marker.category === "userQuest" ? "퀘스트용" : "연결 시 복제"}</small></label>; })}{mapsLoaded && markerSearch.trim().length >= 2 && !matchingMarkers.length && <small>일치하는 마커가 없습니다.</small>}</div></fieldset><fieldset className="quest-access-editor"><legend>개방 조건</legend><label className="quest-access-enabled"><input type="checkbox" checked={accessEnabled} onChange={(event) => setAccessEnabled(event.target.checked)} />직접 설정</label>{accessEnabled && <><label>상인<select value={trader} onChange={(event) => setTrader(event.target.value)}>{["Other", ...questTraders].map((name) => <option key={name} value={name}>{traderNamesKo[name] ?? name}</option>)}</select></label><label>플레이어 레벨<input type="number" min="0" value={playerLevel} onChange={(event) => setPlayerLevel(Number(event.target.value))} /></label><section className="quest-trader-requirements"><strong>상인별 평판 조건</strong>{traderRequirements.map((requirement, index) => <div className="quest-trader-requirement" key={index}><select aria-label="조건 상인" value={requirement.trader} onChange={(event) => setTraderRequirements((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, trader: event.target.value } : entry))}>{questTraders.map((name) => <option key={name} value={name}>{traderNamesKo[name] ?? name}</option>)}</select><select aria-label="필요 평판 등급" value={requirement.loyaltyLevel} onChange={(event) => setTraderRequirements((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, loyaltyLevel: Number(event.target.value) } : entry))}><option value={0}>등급 조건 없음</option>{[1, 2, 3, 4].map((level) => <option key={level} value={level}>LL{level} 이상</option>)}</select><input aria-label="최소 상인 평판" type="number" step="0.01" value={requirement.minimumReputation ?? ""} placeholder="최소 평판 점수" onChange={(event) => setTraderRequirements((current) => current.map((entry, entryIndex) => entryIndex === index ? { ...entry, minimumReputation: event.target.value.trim() === "" ? null : Number(event.target.value) } : entry))} /><button type="button" onClick={() => setTraderRequirements((current) => current.filter((_, entryIndex) => entryIndex !== index))}>조건 삭제</button></div>)}<button type="button" onClick={() => setTraderRequirements((current) => [...current, { trader: questTraders.find((name) => !current.some((entry) => entry.trader === name)) ?? questTraders[0], loyaltyLevel: 1, minimumReputation: null }])}>상인 평판 조건 추가</button></section><label>필요 선행 퀘스트 수<input type="number" min="0" value={prerequisiteQuestCount} onChange={(event) => setPrerequisiteQuestCount(Number(event.target.value))} /></label><label>선행 퀘스트 검색 (영문/한글)<input value={prerequisiteSearch} onChange={(event) => setPrerequisiteSearch(event.target.value)} placeholder="퀘스트 이름 입력" /></label>{prerequisiteSearch.trim().length >= 2 && <div className="quest-prerequisite-search-results">{prerequisiteResults.map((candidate) => <button type="button" key={candidate.id} onClick={() => addPrerequisite(candidate)}><strong>{candidate.titleKo || candidate.title}</strong><small>{candidate.title}</small></button>)}{!prerequisiteResults.length && <small>검색 결과가 없습니다.</small>}</div>}<div className="quest-prerequisite-selected"><strong>선행 퀘스트 목록</strong>{selectedPrerequisites.map((title, index) => { const parent = quests.find((candidate) => normalizedQuestSearch(candidate.title) === normalizedQuestSearch(title) || normalizedQuestSearch(candidate.titleKo) === normalizedQuestSearch(title)); return <div key={`${title}-${index}`}><span>{parent ? `${parent.titleKo || parent.title} · ${parent.title}` : title}</span><button type="button" onClick={() => setPrerequisiteQuestTitles((current) => current.split(/\r?\n/).filter((_, itemIndex) => itemIndex !== index).join("\n"))}>삭제</button></div>; })}</div></>}</fieldset><fieldset className="quest-failure-editor"><legend>실패 조건</legend><label>실패 조건 설명<textarea value={failureCondition} onChange={(event) => setFailureCondition(event.target.value)} placeholder="예: 사망하거나 제한된 탈출 상태가 누적되면 진행도를 초기화" /></label><label className="quest-failure-reset"><input type="checkbox" checked={resetObjectiveProgressOnFail} onChange={(event) => setResetObjectiveProgressOnFail(event.target.checked)} />실패 기록 시 목표 진행도 초기화</label><small>게임 이벤트는 앱에서 자동 감지하지 않습니다. 조건이 발생하면 퀘스트 실패 기록 기능으로 반영하세요.</small></fieldset><fieldset className="quest-auto-fail-editor"><legend>선택 분기 퀘스트</legend><p>목록에 연결된 퀘스트 중 하나를 완료하면 나머지 연결 퀘스트를 자동으로 실패 처리합니다. 한쪽에서 연결하면 서로 적용됩니다.</p><label>선택 분기 퀘스트 검색 (영문/한글)<input value={autoFailSearch} onChange={(event) => setAutoFailSearch(event.target.value)} placeholder="퀘스트 이름 입력" /></label>{autoFailSearch.trim().length >= 2 && <div className="quest-auto-fail-results">{autoFailResults.map((candidate) => <button type="button" key={candidate.id} onClick={() => { setMutuallyExclusiveQuestIds((current) => [...current, candidate.id]); setAutoFailSearch(""); }}><strong>{candidate.titleKo || candidate.title}</strong><small>{candidate.title}</small></button>)}{!autoFailResults.length && <small>추가할 퀘스트가 없습니다.</small>}</div>}<div className="quest-auto-fail-selected"><strong>연결된 선택 분기 · {mutuallyExclusiveQuestIds.length}개</strong>{mutuallyExclusiveQuestIds.map((id) => { const candidate = quests.find((entry) => entry.id === id); return <div key={id}><span>{candidate ? `${candidate.titleKo || candidate.title} · ${candidate.title}` : `퀘스트 ${id}`}</span><button type="button" onClick={() => setMutuallyExclusiveQuestIds((current) => current.filter((value) => value !== id))}>제거</button></div>; })}{!mutuallyExclusiveQuestIds.length && <small>등록된 퀘스트가 없습니다.</small>}</div></fieldset><footer><button type="button" onClick={onCancel}>취소</button><button type="submit">저장</button></footer></form></div>;
}

function QuestsPage({ completed, setCompleted, completedAt, setCompletedAt, activeQuests, setQuestActive, failedQuests, setQuestFailed, setFailedQuests, autoFailedSourcesByTarget, setAutoFailedSourcesByTarget, profile, updateProfile, questVisibility, showCompletedQuests, showPastEventQuests, storyProgress, updateStoryProgress }: { completed: Set<number>; setCompleted: (value: Set<number>) => void; completedAt: Record<number, number>; setCompletedAt: (value: Record<number, number>) => void; activeQuests: Set<number>; setQuestActive: (questId: number, active: boolean) => void; failedQuests: Set<number>; setQuestFailed: (questId: number) => void; setFailedQuests: (value: Set<number>) => void; autoFailedSourcesByTarget: Record<number, number[]>; setAutoFailedSourcesByTarget: (value: Record<number, number[]>) => void; profile: PlayerProfile; updateProfile: (value: PlayerProfile) => void; questVisibility: QuestVisibility; showCompletedQuests: boolean; showPastEventQuests: boolean; storyProgress: StoryProgress; updateStoryProgress: (chapter: string, value: StoryProgress[string]) => void }) {
  const [expandedQuestImage, setExpandedQuestImage] = useState<{ src: string; alt: string } | null>(null);
  useEffect(() => {
    if (!expandedQuestImage) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setExpandedQuestImage(null); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [expandedQuestImage]);
  const [payload, setPayload] = useState<QuestPayload | null>(null);
  const [selected, setSelected] = useState<QuestRecord | null>(null);
  const [query, setQuery] = useState("");
  const [questSort, setQuestSort] = useState<"reputation" | "name">("reputation");
  const [collapsedQuestGroups, setCollapsedQuestGroups] = useState<Record<string, boolean>>(() => {
    const defaults = { "category-1": true, "category-2": true, "category-3": true, "category-4": true, "category-major": false, "category-main": true, "category-0": true };
    try { return { ...defaults, ...JSON.parse(localStorage.getItem(QUEST_GROUP_COLLAPSE_KEY) ?? "{}") }; } catch { return defaults; }
  });
  const [questItemNames, setQuestItemNames] = useState<Record<string, string>>({});
  const [questItemSearchNames, setQuestItemSearchNames] = useState<Record<string, string>>({});
  const [trader, setTrader] = useState("All traders");
  const [questGrouping, setQuestGrouping] = useState<"trader" | "map">(() => { try { return localStorage.getItem("fieldnote.questGrouping") === "map" ? "map" : "trader"; } catch { return "trader"; } });
  const [selectedQuestMap, setSelectedQuestMap] = useState("all");
  const [view, setView] = useState<"traders" | "story">("traders");
  const [selectedStoryChapter, setSelectedStoryChapter] = useState<string | null>(null);
  const [storyChapterEdits, setStoryChapterEdits] = useState<Record<string, StoryChapterEdit>>(() => { try { return JSON.parse(localStorage.getItem("fieldnote.storyChapterEdits") ?? "{}"); } catch { return {}; } });
  const [storySaveError, setStorySaveError] = useState("");
  const [storyEditorChapter, setStoryEditorChapter] = useState<string | null>(null);
  useEffect(() => { let cancelled = false; void loadStoryChapterEdits().then((edits) => { if (!cancelled) setStoryChapterEdits(edits as Record<string, StoryChapterEdit>); }).catch((reason) => console.error("Failed to load story edits", reason)); return () => { cancelled = true; }; }, []);
  const saveStoryChapterEdit = async (chapter: string, edit: StoryChapterEdit) => {
    const next = { ...storyChapterEdits, [chapter]: edit };
    try {
      await saveStoryChapterEdits(next);
      setStoryChapterEdits(next);
      setStorySaveError("");
      if (chapter === "The Ticket" && edit.ticketEndingBranch) updateTicketEnding(edit.ticketEndingBranch);
      window.dispatchEvent(new CustomEvent("fieldnote-story-chapter-updated", { detail: { chapter, edit } }));
      setStoryEditorChapter(null);
    } catch (reason) {
      console.error("Failed to save story edits", reason);
      setStorySaveError("스토리 편집을 저장하지 못했습니다. 앱 저장 공간을 확인한 뒤 다시 시도해 주세요.");
    }
  };
  useEffect(() => { const openEditor = (event: Event) => { const chapter = (event as CustomEvent<string>).detail; if (mainStoryChapters.some((entry) => entry.title === chapter)) setStoryEditorChapter(chapter); }; window.addEventListener("fieldnote-edit-story-chapter", openEditor); return () => window.removeEventListener("fieldnote-edit-story-chapter", openEditor); }, []);
  const [storyObjectiveProgress, setStoryObjectiveProgress] = useState<Record<string, number[]>>(() => {
    try {
      const savedCounts = localStorage.getItem("fieldnote.storyObjectiveCounts");
      if (savedCounts) return JSON.parse(savedCounts);
      const legacy = JSON.parse(localStorage.getItem("fieldnote.storyObjectiveProgress") ?? "{}") as Record<string, number[]>;
      const migrated: Record<string, number[]> = {};
      for (const chapter of mainStoryChapters) {
        const steps = storyChapterEdits[chapter.title]?.steps ?? storyChapterGuides[chapter.title] ?? [];
        migrated[chapter.title] = steps.map((step, index) => (legacy[chapter.title] ?? []).includes(index) ? Math.max(1, step.count ?? 1) : 0);
      }
      if (Object.keys(legacy).length) localStorage.setItem("fieldnote.storyObjectiveCounts", JSON.stringify(migrated));
      return migrated;
    } catch { return {}; }
  });
  const updateStoryObjective = (chapter: string, index: number, count: number, storageKey = chapter, activeSteps?: StoryGuideStepWithImages[]) => {
    const steps = activeSteps ?? storyChapterEdits[chapter]?.steps ?? storyChapterGuides[chapter] ?? [];
    const total = Math.max(1, steps[index]?.count ?? 1);
    const counts = [...(storyObjectiveProgress[storageKey] ?? [])];
    counts[index] = Math.max(0, Math.min(total, Math.floor(count)));
    const next = { ...storyObjectiveProgress, [storageKey]: counts };
    setStoryObjectiveProgress(next);
    localStorage.setItem("fieldnote.storyObjectiveCounts", JSON.stringify(next));
    if (count > 0 && storyProgress[chapter] !== "completed" && storyProgress[chapter] !== "active") updateStoryProgress(chapter, "active");
  };
  const recommendedStoryChapter = mainStoryChapters.find((chapter) => storyProgress[chapter.title] === "active") ?? mainStoryChapters.find((chapter) => storyProgress[chapter.title] !== "completed");
  const completedStoryChapterCount = mainStoryChapters.filter((chapter) => storyProgress[chapter.title] === "completed").length;
  const [ticketEnding, setTicketEnding] = useState<TicketEnding>(() => { const saved = localStorage.getItem(STORY_ENDING_KEY); return saved && saved in ticketEndings ? saved as TicketEnding : "Savior"; });
  const updateTicketEnding = (value: TicketEnding) => { setTicketEnding(value); localStorage.setItem(STORY_ENDING_KEY, value); };
  const [showOriginal, setShowOriginal] = useState(false);
  const [editorQuest, setEditorQuest] = useState<QuestRecord | null>(null);
  const [chainManagerOpen, setChainManagerOpen] = useState(false);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [customQuestEdits, setCustomQuestEdits] = useState<Record<number, Partial<QuestRecord>>>(() => { try { const saved = localStorage.getItem("fieldnote.questEdits") ?? "{}"; const normalized = normalizeSavedQuestEdits(JSON.parse(saved)); const serialized = JSON.stringify(normalized); if (serialized !== saved) localStorage.setItem("fieldnote.questEdits", serialized); return normalized; } catch { return {}; } });
  const [objectiveProgress, setObjectiveProgress] = useState<ObjectiveState>(() => { try { return JSON.parse(localStorage.getItem(OBJECTIVE_PROGRESS_KEY) ?? "{}"); } catch { return {}; } });
  const [submittedQuestItems, setSubmittedQuestItems] = useState<Record<string, { item: string; count: number; foundInRaid: boolean }>>(() => { try { return JSON.parse(localStorage.getItem("fieldnote.questSubmittedItems") ?? "{}"); } catch { return {}; } });
  const [questSubmitChoices, setQuestSubmitChoices] = useState<Record<string, string>>(() => { try { return JSON.parse(localStorage.getItem("fieldnote.questSubmitChoices") ?? "{}"); } catch { return {}; } });
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetch("/quests/quests.en.json").then(async (response) => {
      if (!response.ok) throw new Error("저장된 퀘스트 데이터를 읽지 못했습니다.");
      return response.json() as Promise<QuestPayload>;
    }).then(async (data) => {
      const conditionsResponse = await fetch("/quests/quest-conditions.source.json");
      const conditions = conditionsResponse.ok ? await conditionsResponse.json() as { quests: { id: number; trader: string; prerequisites: string; requirements: string }[] } : { quests: [] };
      const conditionsById = new globalThis.Map(conditions.quests.map((condition) => [condition.id, condition]));
      const quests = data.quests.map((quest) => {
        const condition = conditionsById.get(quest.id);
        return { ...quest, ...(condition ? { wikiTrader: condition.trader, wikiPrerequisites: condition.prerequisites, wikiRequirements: condition.requirements } : {}), ...(customQuestEdits[quest.id] ?? {}) };
      }).filter((quest) => !isPastEventQuest(quest));
      const remainingEdits = Object.fromEntries(Object.entries(customQuestEdits).filter(([, edit]) => !isPastEventQuest(edit as QuestRecord)));
      if (Object.keys(remainingEdits).length !== Object.keys(customQuestEdits).length) {
        setCustomQuestEdits(remainingEdits);
        localStorage.setItem("fieldnote.questEdits", JSON.stringify(remainingEdits));
      }
      return { ...data, quests: quests.concat(Object.values(remainingEdits).filter((edit) => edit.id && !data.quests.some((quest) => quest.id === edit.id)) as QuestRecord[]) };
    }).then((data) => {
      if (!cancelled) {
        setPayload(data);
        setSelected(data.quests[0] ?? null);
      }
    }).catch((reason: unknown) => {
      if (!cancelled) setError(reason instanceof Error ? reason.message : "퀘스트 데이터를 불러오지 못했습니다.");
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!payload) return;
    const requestedId = Number(sessionStorage.getItem("fieldnote.openQuestFromMap"));
    if (!Number.isFinite(requestedId)) return;
    sessionStorage.removeItem("fieldnote.openQuestFromMap");
    const requestedQuest = payload.quests.find((quest) => quest.id === requestedId);
    if (!requestedQuest) return;
    setSelected(requestedQuest);
    setQuery("");
    setTrader("All traders");
    setView("traders");
    setSelectedStoryChapter(null);
  }, [payload]);

  const openQuestEditor = (quest: QuestRecord) => setEditorQuest(quest);
  const saveQuestEditor = (quest: QuestRecord, edit: Partial<QuestRecord>) => {
    const mode = profile.prestigeMode === "PVE" ? "pve" : "pvp";
    const existingSubmitGroups = quest.customSubmitGroups ?? questSubmitData.modes[mode].find((entry) => entry.questId === quest.id)?.groups.filter((group) => group.type === "giveItem") ?? [];
    if (JSON.stringify(existingSubmitGroups) !== JSON.stringify(edit.customSubmitGroups ?? [])) {
      const submittedForQuest = Object.entries(submittedQuestItems).filter(([key]) => key.startsWith(`${quest.id}:`));
      if (submittedForQuest.length) {
        const hideoutMaterials = { ...profile.hideoutMaterials };
        const hideoutMaterialsInRaid = { ...profile.hideoutMaterialsInRaid };
        for (const [, saved] of submittedForQuest) {
          hideoutMaterials[saved.item] = (hideoutMaterials[saved.item] ?? 0) + saved.count;
          if (saved.foundInRaid) hideoutMaterialsInRaid[saved.item] = (hideoutMaterialsInRaid[saved.item] ?? 0) + saved.count;
        }
        updateProfile({ ...profile, hideoutMaterials, hideoutMaterialsInRaid });
        const remainingSubmissions = Object.fromEntries(Object.entries(submittedQuestItems).filter(([key]) => !key.startsWith(`${quest.id}:`)));
        setSubmittedQuestItems(remainingSubmissions); localStorage.setItem("fieldnote.questSubmittedItems", JSON.stringify(remainingSubmissions));
        const remainingChoices = Object.fromEntries(Object.entries(questSubmitChoices).filter(([key]) => !key.startsWith(`${quest.id}:`)));
        setQuestSubmitChoices(remainingChoices); localStorage.setItem("fieldnote.questSubmitChoices", JSON.stringify(remainingChoices));
      }
    }
    const savedEdit = quest.id < 0 ? { ...quest, ...edit, id: quest.id } : edit;
    const nextEdits = { ...customQuestEdits, [quest.id]: savedEdit };
    const selectedExclusiveIds = new Set(edit.mutuallyExclusiveQuestIds ?? []);
    const previouslyLinkedIds = new Set([...(quest.mutuallyExclusiveQuestIds ?? []), ...(payload?.quests.filter((candidate) => candidate.mutuallyExclusiveQuestIds?.includes(quest.id)).map((candidate) => candidate.id) ?? [])]);
    for (const relatedId of new Set([...previouslyLinkedIds, ...selectedExclusiveIds])) {
      const relatedQuest = payload?.quests.find((entry) => entry.id === relatedId);
      if (!relatedQuest) continue;
      const relatedExclusiveIds = new Set(relatedQuest.mutuallyExclusiveQuestIds ?? []);
      if (selectedExclusiveIds.has(relatedId)) relatedExclusiveIds.add(quest.id);
      else relatedExclusiveIds.delete(quest.id);
      nextEdits[relatedId] = { ...(customQuestEdits[relatedId] ?? {}), mutuallyExclusiveQuestIds: [...relatedExclusiveIds] };
    }
    setCustomQuestEdits(nextEdits); localStorage.setItem("fieldnote.questEdits", JSON.stringify(nextEdits));
    const updated = { ...quest, ...edit };
    setPayload((current) => current ? { ...current, quests: current.quests.map((entry) => entry.id === quest.id ? updated : nextEdits[entry.id]?.mutuallyExclusiveQuestIds ? { ...entry, mutuallyExclusiveQuestIds: nextEdits[entry.id].mutuallyExclusiveQuestIds } : entry) } : current);
    setSelected(updated); setEditorQuest(null);
  };
  const saveQuestChainChanges = (changes: Record<number, Partial<QuestRecord>>) => {
    const nextEdits = { ...customQuestEdits };
    for (const [idText, change] of Object.entries(changes)) {
      const id = Number(idText);
      nextEdits[id] = { ...(nextEdits[id] ?? {}), ...change };
    }
    setCustomQuestEdits(nextEdits);
    localStorage.setItem("fieldnote.questEdits", JSON.stringify(nextEdits));
    setPayload((current) => current ? { ...current, quests: current.quests.map((quest) => changes[quest.id] ? { ...quest, ...changes[quest.id] } : quest) } : current);
    setSelected((current) => current && changes[current.id] ? { ...current, ...changes[current.id] } : current);
    setChainManagerOpen(false);
  };
  const addCustomQuest = () => {
    if (!payload) return;
    const id = Math.min(0, ...payload.quests.map((quest) => quest.id)) - 1;
    const quest: QuestRecord = { id, title: "새 퀘스트", titleKo: "새 퀘스트", objectivesKo: [], url: "", content: "새 퀘스트\n\n== Dialogue ==\n\n== Objectives ==\n\n== Rewards ==", trader: "Other", map: "", prerequisites: "", unlocks: "", kappa: false };
    const next = { ...customQuestEdits, [id]: quest };
    setCustomQuestEdits(next); localStorage.setItem("fieldnote.questEdits", JSON.stringify(next));
    const updated = { ...payload, quests: [quest, ...payload.quests] }; setPayload(updated); setSelected(quest);
    setEditorQuest(quest);
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/items.json").then((response) => response.ok ? response.json() as Promise<{ id?: string; name?: string; nameKo?: string }[]> : []).then((items) => {
      if (!cancelled) { setQuestItemNames(Object.fromEntries(items.filter((item) => item.id && (item.nameKo || item.name)).map((item) => [item.id!, item.nameKo || item.name!]))); setQuestItemSearchNames(Object.fromEntries(items.filter((item) => item.id).map((item) => [item.id!, `${item.name ?? ""} ${item.nameKo ?? ""}`.trim()]))); }
    }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const visibleQuests = (payload?.quests ?? []).filter((quest) => showPastEventQuests || !isPastEventQuest(quest));
  const traders = traderOrder.filter((name) => visibleQuests.some((quest) => getQuestTrader(quest) === name));
  const filtered = visibleQuests.filter((quest) => {
    const translatedText = quest.sectionsKo?.map((section) => section.text).join(" ") ?? "";
    const matchesSearch = `${quest.title} ${quest.titleKo} ${quest.content} ${translatedText}`.toLocaleLowerCase().includes(query.toLocaleLowerCase());
    const matchesConditions = questVisibility === "all" || (!!payload && questConditionsMet(quest, payload, completed, completedAt, activeQuests, failedQuests, profile, storyProgress));
    return matchesSearch && matchesConditions && (showCompletedQuests || !completed.has(quest.id)) && (trader === "All traders" || getQuestTrader(quest) === trader);
  });
  const questListGroups = questSort === "reputation"
    ? ([1, 2, 3, 4, "major", "main", 0] as const).map((level) => ({ level, levelQuests: filtered.filter((quest) => {
      if (quest.manualQuestCategory !== undefined) return quest.manualQuestCategory === level;
      return typeof level === "number" && (explicitTraderLevel(quest) ?? 0) === level;
    }) }))
    : [{ level: null as number | "major" | "main" | null, levelQuests: [...filtered].sort((a, b) => getQuestTitle(a).localeCompare(getQuestTitle(b), "ko")) }];
  const questMapGroups = (() => {
    const grouped = new globalThis.Map<string, QuestRecord[]>();
    for (const quest of filtered) {
      const maps = [...new Set((quest.map ?? "").split(/,|\bor\b/i).map((name) => name.trim()).filter(Boolean))];
      for (const map of maps.length ? maps : ["맵 미지정"]) grouped.set(map, [...(grouped.get(map) ?? []), quest]);
    }
    const categoryOrder: (number | "major" | "main")[] = [1, 2, 3, 4, "major", "main", 0];
    return [...grouped].map(([map, quests]) => {
      const ordered = [...quests].sort((a, b) => {
        if (questSort === "name") return getQuestTitle(a).localeCompare(getQuestTitle(b), "ko");
        const category = (quest: QuestRecord) => quest.manualQuestCategory ?? explicitTraderLevel(quest) ?? 0;
        const rank = (quest: QuestRecord) => { const index = categoryOrder.indexOf(category(quest)); return index < 0 ? categoryOrder.length : index; };
        return rank(a) - rank(b) || visibleQuests.indexOf(a) - visibleQuests.indexOf(b);
      });
      return { map, quests: ordered, entries: groupRelatedQuestChains(ordered, payload?.quests ?? []) };
    }).sort((a, b) => a.map === "맵 미지정" ? 1 : b.map === "맵 미지정" ? -1 : toKoreanMap(a.map).localeCompare(toKoreanMap(b.map), "ko"));
  })();
  const availableQuestMaps = (() => {
    const grouped = new globalThis.Map<string, number>();
    for (const quest of visibleQuests) {
      const maps = [...new Set((quest.map ?? "").split(/,|\bor\b/i).map((name) => name.trim()).filter(Boolean))];
      for (const map of maps.length ? maps : ["맵 미지정"]) grouped.set(map, (grouped.get(map) ?? 0) + 1);
    }
    return [...grouped].sort(([a], [b]) => a === "맵 미지정" ? 1 : b === "맵 미지정" ? -1 : toKoreanMap(a).localeCompare(toKoreanMap(b), "ko"));
  })();
  const questCategoryById = new globalThis.Map(filtered.map((quest) => [quest.id, quest.manualQuestCategory ?? explicitTraderLevel(quest) ?? 0] as [number, number | "major" | "main"]));
  const questListEntries = groupRelatedQuestChains(filtered, payload?.quests ?? []);
  const selectedQuestSections = (() => {
    if (!selected) return [];
    const sections = getQuestSections(selected.content);
    const present = new Set(sections.map((section) => section.title.toLowerCase()));
    for (const section of selected.sectionsKo ?? []) {
      const key = section.title.toLowerCase();
      if (["dialogue", "objectives", "rewards"].includes(key) && !present.has(key) && section.text.trim()) {
        sections.push({ title: section.title, text: "" });
        present.add(key);
      }
    }
    if (!present.has("objectives") && selected.objectivesKo?.some((objective) => objective.trim())) sections.push({ title: "Objectives", text: "" });
    return sections.filter((section) => ["dialogue", "objectives", "rewards"].includes(section.title.toLowerCase()));
  })();
  const renderQuestRow = (quest: QuestRecord, key = String(quest.id)) => <button type="button" key={key} onClick={() => setSelected(quest)} className={`quest-list-item ${selected?.id === quest.id ? "selected" : ""} ${completed.has(quest.id) ? "completed" : ""}`}>
    <span className="quest-list-check">{completed.has(quest.id) ? "✓" : ""}</span><span className="quest-list-copy"><strong>{getQuestTitle(quest)}</strong><small>{toKoreanTrader(getQuestTrader(quest))} · {quest.objectivesKo[0] ?? getQuestSections(quest.content).find((section) => section.title.toLowerCase() === "objectives")?.text.split("\n")[0] ?? "상세 정보 보기"}</small></span><span className="quest-chevron">›</span>
  </button>;
  const updateObjective = (quest: QuestRecord, index: number, value: number, total: number) => {
    const objectives = questObjectives(quest);
    const next: ObjectiveState = { ...objectiveProgress, [quest.id]: [...(objectiveProgress[quest.id] ?? objectives.map(() => 0))] };
    next[quest.id][index] = Math.min(total, Math.max(0, value));
    setObjectiveProgress(next);
    localStorage.setItem(OBJECTIVE_PROGRESS_KEY, JSON.stringify(next));
  };
  const submitQuestItem = (key: string, item: string, count: number, foundInRaid: boolean, checked: boolean) => {
    const existing = submittedQuestItems[key];
    const selectedItem = existing?.item ?? item;
    const qty = existing?.count ?? count;
    const sign = checked ? -1 : 1;
    if (checked && existing) return;
    const owned = profile.hideoutMaterials[selectedItem] ?? 0;
    const firOwned = profile.hideoutMaterialsInRaid[selectedItem] ?? 0;
    updateProfile({ ...profile,
      hideoutMaterials: { ...profile.hideoutMaterials, [selectedItem]: Math.max(0, owned + sign * qty) },
      hideoutMaterialsInRaid: { ...profile.hideoutMaterialsInRaid, [selectedItem]: Math.max(0, firOwned + sign * (foundInRaid ? qty : 0)) },
    });
    const next = { ...submittedQuestItems };
    if (checked) next[key] = { item: selectedItem, count: qty, foundInRaid };
    else delete next[key];
    setSubmittedQuestItems(next);
    localStorage.setItem("fieldnote.questSubmittedItems", JSON.stringify(next));
  };
  const toggleCompleted = (quest: QuestRecord) => {
    const next = new Set(completed);
    const nextCompletedAt = { ...completedAt };
    const repRewards = getQuestTraderReputationRewards(quest);
    const traderRep = { ...profile.traderRep };
    const direction = next.has(quest.id) ? -1 : 1;
    if (direction > 0 && payload && !questConditionsMet(quest, payload, completed, completedAt, activeQuests, failedQuests, profile, storyProgress)) {
      const modeWarning = isQuestAvailableInMode(quest, profile.prestigeMode) ? "" : `현재 ${profile.prestigeMode} 모드에서 이용할 수 없는 퀘스트입니다.\n`;
      const conditions = questConditionLabel(quest, payload.quests, profile.prestigeMode);
      if (!window.confirm(`${modeWarning}퀘스트 조건이 충족되지 않았습니다.\n조건: ${conditions}\n\n그래도 완료로 표시할까요?`)) return;
    }
    if (direction < 0) { next.delete(quest.id); delete nextCompletedAt[quest.id]; } else { next.add(quest.id); nextCompletedAt[quest.id] = Date.now(); setQuestActive(quest.id, false); }
    const nextFailed = new Set(failedQuests);
    const nextAutoFailedSources = Object.fromEntries(Object.entries(autoFailedSourcesByTarget).map(([targetId, sources]) => [Number(targetId), [...sources]])) as Record<number, number[]>;
    if (direction > 0) {
      const conflictingQuestIds = new Set([...(quest.mutuallyExclusiveQuestIds ?? []), ...(payload?.quests.filter((candidate) => candidate.mutuallyExclusiveQuestIds?.includes(quest.id)).map((candidate) => candidate.id) ?? [])]);
      for (const targetId of conflictingQuestIds) {
        if (completed.has(targetId)) continue;
        const sources = nextAutoFailedSources[targetId] ?? [];
        if (failedQuests.has(targetId) && sources.length === 0) continue;
        nextAutoFailedSources[targetId] = [...new Set([...sources, quest.id])];
        setQuestActive(targetId, false);
        nextFailed.add(targetId);
      }
    } else {
      for (const [targetIdText, sources] of Object.entries(nextAutoFailedSources)) {
        const remainingSources = sources.filter((sourceId) => sourceId !== quest.id);
        if (remainingSources.length === sources.length) continue;
        const targetId = Number(targetIdText);
        if (remainingSources.length) nextAutoFailedSources[targetId] = remainingSources;
        else { delete nextAutoFailedSources[targetId]; nextFailed.delete(targetId); }
      }
    }
    for (const [traderName, rep] of repRewards) traderRep[traderName] = Number(((traderRep[traderName] ?? 0) + direction * rep).toFixed(2));
    localStorage.setItem("fieldnote.completedQuests", JSON.stringify([...next]));
    localStorage.setItem(COMPLETED_QUEST_AT_KEY, JSON.stringify(nextCompletedAt));
    setCompleted(next);
    setCompletedAt(nextCompletedAt);
    setFailedQuests(nextFailed);
    setAutoFailedSourcesByTarget(nextAutoFailedSources);
    localStorage.setItem("fieldnote.failedQuests", JSON.stringify([...nextFailed]));
    localStorage.setItem("fieldnote.autoFailedQuestSources", JSON.stringify(nextAutoFailedSources));
    if (repRewards.length) updateProfile({ ...profile, traderRep });
  };
  const toggleQuestFailed = (quest: QuestRecord) => {
    if (failedQuests.has(quest.id)) { setQuestFailed(quest.id); return; }
    const shouldResetProgress = quest.resetObjectiveProgressOnFail ?? /\b(?:reset|restart)\b/i.test(getQuestFailureCondition(quest));
    if (shouldResetProgress) {
      const hasProgress = (objectiveProgress[quest.id] ?? []).some((value) => value > 0);
      if (hasProgress && !window.confirm("실패로 기록하면 이 퀘스트의 목표 진행도가 초기화됩니다. 계속할까요?")) return;
      const next = { ...objectiveProgress };
      delete next[quest.id];
      setObjectiveProgress(next);
      localStorage.setItem(OBJECTIVE_PROGRESS_KEY, JSON.stringify(next));
    }
    setQuestActive(quest.id, false);
    setQuestFailed(quest.id);
  };

  return <div className="page-content quest-page">
    <div className="page-heading"><div><div className="eyebrow"><span className="live-dot" /> QUEST ARCHIVE</div><h1>퀘스트 <em>데이터베이스</em></h1><p>영문 위키 원문을 기준으로 합니다. 게임 내 한국어 문구와 일치하는 제목·목표에만 번역을 적용하며 나머지는 원문을 보존합니다.</p></div><span className="tag">{payload ? `${payload.quests.length} QUEST PAGES` : "SYNCING"}</span></div>
    <div className="quest-toolbar">
      <button type="button" className="quest-mode-tab" onClick={addCustomQuest}>새 퀘스트 추가</button>
      <label className="quest-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="퀘스트 이름 또는 내용 검색" /></label>
      <button type="button" className={`quest-mode-tab ${view === "traders" ? "active" : ""}`} onClick={() => { setView("traders"); setSelectedStoryChapter(null); }}>상인 임무</button><button type="button" className={`quest-mode-tab ${view === "story" ? "active" : ""}`} onClick={() => setView("story")}>스토리 임무</button>
      <label className="quest-sort">목록 기준<select value={questGrouping} onChange={(event) => { const next = event.target.value as typeof questGrouping; setQuestGrouping(next); setTrader("All traders"); try { localStorage.setItem("fieldnote.questGrouping", next); } catch { /* Keep the current session usable if storage is full. */ } }}><option value="trader">상인별</option><option value="map">맵별</option></select></label><label className="quest-sort">정렬<select value={questSort} onChange={(event) => setQuestSort(event.target.value as typeof questSort)}><option value="reputation">평판 등급순</option><option value="name">이름순</option></select></label>
      <span>{filtered.length}개 표시 · {completed.size}개 완료</span>
    </div>
    {view === "traders" && questGrouping === "trader" && <nav className="trader-carousel" aria-label="상인 선택"><button type="button" className={`trader-carousel-card ${trader === "All traders" ? "active" : ""}`} onClick={() => setTrader("All traders")}><span className="trader-portrait all-traders">ALL</span><b>전체 상인</b></button>{traders.map((name) => <button type="button" key={name} className={`trader-carousel-card ${trader === name ? "active" : ""}`} onClick={() => setTrader(name)}><img className="trader-portrait" src={`/images/traders/${traderPortraitSlug[name] ?? name.toLowerCase()}.webp`} alt="" onError={(event) => { event.currentTarget.style.display = "none"; }} /><b>{toKoreanTrader(name)}</b><small>{traderLevelLabel(name, profile)} · {(payload?.quests ?? []).filter((quest) => getQuestTrader(quest) === name).length} 임무</small></button>)}</nav>}
    {view === "traders" && questGrouping === "map" && <nav className="trader-carousel quest-map-carousel" aria-label="맵 선택"><button type="button" className={`trader-carousel-card ${selectedQuestMap === "all" ? "active" : ""}`} onClick={() => setSelectedQuestMap("all")}><span className="trader-portrait all-traders">ALL</span><b>전체 맵</b><small>{filtered.length}개 임무</small></button>{availableQuestMaps.map(([map, count]) => <button type="button" key={map} className={`trader-carousel-card ${selectedQuestMap === map ? "active" : ""}`} onClick={() => setSelectedQuestMap(map)}><span className="trader-portrait all-traders">⌖</span><b>{toKoreanMap(map)}</b><small>{count}개 임무</small></button>)}</nav>}
    {error ? <div className="quest-error">{error}</div> : !payload ? <div className="quest-loading">위키 퀘스트 데이터를 불러오는 중…</div> : view === "story" ? <section className={`story-layout ${selectedStoryChapter ? "is-selected" : ""}`}>
      {!selectedStoryChapter ? <><header className="story-layout-heading"><span className="eyebrow">MAIN STORY</span><h2>스토리 임무 챕터</h2><p>진행 상태를 기록하면 다음 챕터를 안내합니다.</p></header>{recommendedStoryChapter ? <section className="story-next-step"><div><span className="eyebrow">NEXT STEP · {completedStoryChapterCount}/{mainStoryChapters.length} 완료</span><h3>{recommendedStoryChapter.title}</h3><p>{storyProgress[recommendedStoryChapter.title] === "active" ? "진행 중인 챕터를 이어서 완료하세요." : "아직 완료하지 않은 다음 챕터입니다."}</p></div><button type="button" onClick={() => setSelectedStoryChapter(recommendedStoryChapter.title)}>이 챕터 보기 <span>→</span></button></section> : <section className="story-next-step is-complete"><div><span className="eyebrow">MAIN STORY COMPLETE</span><h3>모든 스토리 임무 챕터를 완료했습니다</h3><p>진행 상태는 이 기기에 저장되어 있습니다.</p></div></section>}<div className="story-chapter-grid">{mainStoryChapters.map((chapter, index) => { const state = storyProgress[chapter.title] ?? "not-started"; const stateLabel = state === "completed" ? "완료" : state === "active" ? "진행 중" : "시작 전"; return <button type="button" key={chapter.title} className={`story-chapter-card ${state}`} onClick={() => setSelectedStoryChapter(chapter.title)}>{(storyChapterEdits[chapter.title]?.mark ?? (chapter.title === "The Ticket" ? ticketStoryBase.mark : storyChapterMarks[chapter.title])) ? <img className="story-chapter-mark" src={storyChapterEdits[chapter.title]?.mark ?? (chapter.title === "The Ticket" ? ticketStoryBase.mark : storyChapterMarks[chapter.title])} alt="" /> : <BookOpen size={24} />}<span>{String(index + 1).padStart(2, "0")}</span><strong>{chapter.title}</strong><small>{stateLabel}</small></button>; })}</div></> : <><nav className="story-icon-rail" aria-label="스토리 임무 선택"><button type="button" className="story-back" aria-label="챕터 목록으로 돌아가기" title="챕터 목록" onClick={() => setSelectedStoryChapter(null)}>‹</button>{mainStoryChapters.map((chapter) => <button type="button" key={chapter.title} className={`story-icon-button ${selectedStoryChapter === chapter.title ? "active" : ""}`} aria-label={chapter.title} title={chapter.title} onClick={() => setSelectedStoryChapter(chapter.title)}>{(storyChapterEdits[chapter.title]?.mark ?? (chapter.title === "The Ticket" ? ticketStoryBase.mark : storyChapterMarks[chapter.title])) ? <img className="story-chapter-mark" src={storyChapterEdits[chapter.title]?.mark ?? (chapter.title === "The Ticket" ? ticketStoryBase.mark : storyChapterMarks[chapter.title])} alt="" /> : <BookOpen size={21} />}</button>)}</nav><article className="story-chapter-detail">{(() => { const chapter = mainStoryChapters.find((item) => item.title === selectedStoryChapter)!; const ticketEdit = normalizeStoryChapterEdit(storyChapterEdits[chapter.title], chapter.title); const ticketCase = ticketEdit?.ticketArmoredCaseBranch ?? "keep"; const ticketObjectives = chapter.title === "The Ticket" ? [...(ticketEdit?.ticketCaseGoals?.[ticketCase] ?? []), ...(ticketEdit?.ticketEndingGoals?.[ticketEnding] ?? [])] : undefined; const progressKey = chapter.title === "The Ticket" ? `The Ticket::${ticketCase}::${ticketEnding}` : chapter.title; const objectiveProgress = storyObjectiveProgress[progressKey] ?? storyObjectiveProgress[chapter.title] ?? []; return <><div><span className="eyebrow">MAIN STORY CHAPTER</span><h2>{chapter.title}</h2></div><p>{chapter.description}</p><StoryChapterInfo chapter={chapter.title} /><StoryChapterGuide key={chapter.title} chapter={chapter.title} ending={ticketEnding} completedObjectives={objectiveProgress} onObjectiveChange={(index, completed) => updateStoryObjective(chapter.title, index, completed, progressKey, ticketObjectives)} completedCommonObjectives={storyObjectiveProgress["The Ticket::common"] ?? storyObjectiveProgress["The Ticket::" + ticketCase + "::Fallen"]?.slice((ticketEdit?.ticketCaseGoals?.[ticketCase]?.length ?? 0) + 8) ?? []} onCommonObjectiveChange={(index, completed) => updateStoryObjective(chapter.title, index, completed, "The Ticket::common", ticketEdit?.ticketCommonGoals ?? [])} />{selectedStoryChapter === "The Ticket" && <TicketEndingPanel ending={ticketEnding} onChange={updateTicketEnding} caseBranch={ticketCase} onCaseChange={(nextCase) => { const current = normalizeStoryChapterEdit(storyChapterEdits["The Ticket"], "The Ticket") ?? { description: chapter.description, steps: storyChapterGuides["The Ticket"] ?? [] }; void saveStoryChapterEdit("The Ticket", { ...current, ticketArmoredCaseBranch: nextCase }); }} />}<label className="story-progress-control">챕터 진행 상태<select value={storyProgress[chapter.title] ?? "not-started"} onChange={(event) => updateStoryProgress(chapter.title, event.target.value as StoryProgress[string])}><option value="not-started">시작 전</option><option value="active">진행 중</option><option value="completed">완료</option></select></label></>; })()}</article></>}
    </section> : <section className="quest-browser">
      {questGrouping === "trader" && <div className="quest-list" aria-label="??? ??? ??">{questListGroups.map(({ level, levelQuests }) => {
        if (!levelQuests.length) return null;
        const categoryKey = `category-${level ?? "name"}`;
        const categoryCollapsed = collapsedQuestGroups[categoryKey] ?? false;
        const categoryLabel = level === null ? "\uC774\uB984\uC21C" : level === "major" ? "\uC8FC\uC694 \uC784\uBB34" : level === "main" ? "\uC2A4\uD1A0\uB9AC \uC784\uBB34" : level ? `LL${level}` : "\uD3C9\uD310 \uC870\uAC74 \uBBF8\uD45C\uAE30";
        const entries = questListEntries.filter((entry) => {
          if (level === null) return true;
          const firstQuest = entry.type === "chain" ? entry.quests[0] : entry.quest;
          return questCategoryById.get(firstQuest.id) === level;
        });
        if (!entries.length) return null;
        return <section className={`quest-level-group ${categoryCollapsed ? "is-collapsed" : ""}`} key={categoryKey}>
          <h3><button type="button" className="quest-level-toggle" aria-expanded={!categoryCollapsed} onClick={() => setCollapsedQuestGroups((current) => { const next = { ...current, [categoryKey]: !categoryCollapsed }; try { localStorage.setItem(QUEST_GROUP_COLLAPSE_KEY, JSON.stringify(next)); } catch { /* Keep the current session usable if storage is full. */ } return next; })}><span>{categoryLabel}</span><small>{levelQuests.length}{"\uAC1C \uC784\uBB34"}</small><ChevronDown size={16} /></button></h3>
          {!categoryCollapsed && <div className="quest-level-items">{entries.map((entry) => {
            if (entry.type === "quest") return renderQuestRow(entry.quest);
            const chainKey = `chain-${level ?? "name"}-${entry.id}`;
            const chainCollapsed = collapsedQuestGroups[chainKey] ?? false;
            return <section className={`quest-chain-group ${chainCollapsed ? "is-collapsed" : ""}`} key={chainKey}><button type="button" className="quest-chain-toggle" aria-expanded={!chainCollapsed} onClick={() => setCollapsedQuestGroups((current) => { const next = { ...current, [chainKey]: !chainCollapsed }; try { localStorage.setItem(QUEST_GROUP_COLLAPSE_KEY, JSON.stringify(next)); } catch { /* Keep the current session usable if storage is full. */ } return next; })}><span>{entry.title}</span><small>{entry.quests.length}{"\uAC1C \uC5F0\uACC4 \uD018\uC2A4\uD2B8"}</small><ChevronDown size={15} /></button>{!chainCollapsed && <div className="quest-chain-quests">{entry.quests.map((quest) => renderQuestRow(quest, `${chainKey}-${quest.id}`))}</div>}</section>;
          })}</div>}
        </section>;
      })}{filtered.length === 0 && <p className="quest-empty">{"\uD018\uC2A4\uD2B8\uAC00 \uC5C6\uC2B5\uB2C8\uB2E4."}</p>}<button type="button" className="quest-chain-manager-open quest-chain-manager-list-button" disabled={trader === "All traders"} onClick={() => setCategoryManagerOpen(true)}>임무 분류 편집</button><button type="button" className="quest-chain-manager-open quest-chain-manager-list-button" disabled={trader === "All traders"} onClick={() => setChainManagerOpen(true)}>{"\uC5F0\uACC4 \uADF8\uB8F9 \uD3B8\uC9D1"}</button></div>}
      {questGrouping === "map" && <div className="quest-list quest-map-list" aria-label="맵별 퀘스트 목록">
        {questMapGroups.filter(({ map }) => selectedQuestMap === "all" || map === selectedQuestMap).map(({ map, quests, entries }) => {
          const groupKey = `map-${map}`;
          const collapsed = collapsedQuestGroups[groupKey] ?? false;
          return <section className={`quest-map-group ${collapsed ? "is-collapsed" : ""}`} key={map}>
            <h3><button type="button" className="quest-map-toggle" aria-expanded={!collapsed} onClick={() => setCollapsedQuestGroups((current) => { const next = { ...current, [groupKey]: !collapsed }; try { localStorage.setItem(QUEST_GROUP_COLLAPSE_KEY, JSON.stringify(next)); } catch { /* Keep the current session usable if storage is full. */ } return next; })}><span>{toKoreanMap(map)}</span><small>{quests.length}{"개 임무"}</small><ChevronDown size={15} /></button></h3>
            {!collapsed && <div className="quest-map-items">{entries.map((entry) => {
              if (entry.type === "quest") return renderQuestRow(entry.quest);
              const chainKey = `chain-${groupKey}-${entry.id}`;
              const chainCollapsed = collapsedQuestGroups[chainKey] ?? false;
              return <section className={`quest-chain-group ${chainCollapsed ? "is-collapsed" : ""}`} key={chainKey}><button type="button" className="quest-chain-toggle" aria-expanded={!chainCollapsed} onClick={() => setCollapsedQuestGroups((current) => { const next = { ...current, [chainKey]: !chainCollapsed }; try { localStorage.setItem(QUEST_GROUP_COLLAPSE_KEY, JSON.stringify(next)); } catch { /* Keep the current session usable if storage is full. */ } return next; })}><span>{entry.title}</span><small>{entry.quests.length}{"개 연계 퀘스트"}</small><ChevronDown size={15} /></button>{!chainCollapsed && <div className="quest-chain-quests">{entry.quests.map((quest) => renderQuestRow(quest, `${chainKey}-${quest.id}`))}</div>}</section>;
            })}</div>}
          </section>;
        })}{filtered.length === 0 && <p className="quest-empty">퀘스트가 없습니다.</p>}
      </div>}
      <article className="quest-detail">{selected ? <>
      <div className="quest-detail-top"><div><h2>{showOriginal ? selected.title : getQuestTitle(selected)}</h2><div className="quest-tags">{selected.map && <span>{toKoreanMap(selected.map)}</span>}{selected.kappa && <span>카파 필수</span>}<span className="quest-condition-tag">조건: {questConditionLabel(selected, payload?.quests ?? [], profile.prestigeMode)}</span>{selected.unlocks && <span>해금: {getQuestTitle(payload?.quests.find((quest) => quest.title === selected.unlocks) ?? { ...selected, title: selected.unlocks, titleKo: "" })}</span>}</div>{isQuestAvailableInMode(selected, "PVE") !== isQuestAvailableInMode(selected, "PVP") && <p className="quest-mode-unavailable">{isQuestAvailableInMode(selected, "PVE") ? "PvE 전용 퀘스트" : "PvP 전용 퀘스트"}{!isQuestAvailableInMode(selected, profile.prestigeMode) ? " · 현재 모드에서 수락할 수 없음" : ""}</p>}</div><div className="quest-detail-actions"><button type="button" className="quest-view-toggle" onClick={() => openQuestEditor(selected)}>퀘스트 편집</button><button type="button" disabled={!isQuestAvailableInMode(selected, profile.prestigeMode)} className={`quest-active-toggle ${activeQuests.has(selected.id) ? "is-active" : ""}`} aria-pressed={activeQuests.has(selected.id)} onClick={() => setQuestActive(selected.id, !activeQuests.has(selected.id))}>{activeQuests.has(selected.id) ? "\uC9C4\uD589 \uD574\uC81C" : "\uC9C4\uD589 \uD45C\uC2DC"}</button><button type="button" className="quest-view-toggle" aria-pressed={showOriginal} onClick={() => setShowOriginal((value) => !value)}>{showOriginal ? "번역 보기" : "원문 보기"}</button><button type="button" className={`quest-complete ${completed.has(selected.id) ? "is-complete" : ""}`} onClick={() => toggleCompleted(selected)}>{completed.has(selected.id) ? "완료됨 ✓" : "완료 표시"}</button><button type="button" className="quest-failed-toggle" aria-pressed={failedQuests.has(selected.id)} disabled={!failedQuests.has(selected.id) && completed.has(selected.id)} onClick={() => toggleQuestFailed(selected)}>{failedQuests.has(selected.id) ? "\uD018\uC2A4\uD2B8 \uC2E4\uD328 \uD574\uC81C" : "\uD018\uC2A4\uD2B8 \uC2E4\uD328"}</button></div></div>
        {getQuestFailureCondition(selected) && <aside className="quest-failure-condition"><strong>실패 조건</strong><p>{getQuestFailureCondition(selected)}</p>{(selected.resetObjectiveProgressOnFail ?? /\b(?:reset|restart)\b/i.test(getQuestFailureCondition(selected))) && <small>실패 기록 시 목표 진행도가 초기화됩니다.</small>}</aside>}
        <div className="quest-sections">{selectedQuestSections.map((section) => {
          const translatedSection = selected.sectionsKo?.find((item) => item.title === section.title);
          const heading = translatedSection?.titleKo ?? ({ Dialogue: "대화", Requirements: "요구 조건", Objectives: "목표", Rewards: "보상", Guide: "공략", "Failure Penalty": "실패 시 불이익", "Failure Dialogue": "실패 대사", "See also": "관련 문서" } as Record<string, string>)[section.title] ?? section.title;
          const text = showOriginal || !translatedSection ? section.text : normalizeKoreanSpacing(translatedSection.text);
          const sourceLabel = translatedSection?.translationSource === "Tarkov.dev game localization" ? "게임 한국어" : translatedSection ? "영문 기반 번역" : "영문 원문";
          if (section.title.toLowerCase() === "objectives") { const objectives = questObjectives(selected, showOriginal); const savedValues = objectiveProgress[selected.id] ?? []; const isBadRepEvidence = questWikiPage(selected) === "bad_rep_evidence"; const values = objectives.map((objective, index) => { const saved = savedValues[index] ?? 0; return isBadRepEvidence && saved > objective.total ? 0 : Math.min(objective.total, Math.max(0, saved)); }); const done = objectives.filter((objective, index) => values[index] >= objective.total).length; return <section key={section.title}><h3>{heading}<small>{done}/{objectives.length} 완료</small></h3><div className="quest-objectives">{objectives.map((objective, index) => { const current = values[index] ?? 0; const checked = current >= objective.total; return <div className={`quest-objective ${checked ? "complete" : ""}`} key={`${selected.id}-${index}`}><input type="checkbox" checked={checked} aria-label={`${objective.text} 완료`} onChange={(event) => updateObjective(selected, index, event.target.checked ? objective.total : 0, objective.total)} /><span>{objective.text}</span>{objective.total > 1 ? <div className="objective-counter"><button type="button" aria-label="진행도 감소" onClick={() => updateObjective(selected, index, current - 1, objective.total)}><Minus size={13} /></button><input type="number" min={0} max={objective.total} value={current} aria-label="현재 진행 수" onChange={(event) => updateObjective(selected, index, Number(event.target.value) || 0, objective.total)} /><b>/ {objective.total}</b><button type="button" aria-label="진행도 증가" onClick={() => updateObjective(selected, index, current + 1, objective.total)}><Plus size={13} /></button></div> : null}</div>; })}</div>{!!selected.images?.length && <section key="quest-images" className="quest-images"><h3>퀘스트 이미지</h3><div>{selected.images.map((image, index) => <button type="button" className="quest-image-expand" key={String(index) + image.slice(0, 24)} aria-label={`${getQuestTitle(selected)} 이미지 ${index + 1} 확대`} onClick={() => setExpandedQuestImage({ src: image, alt: getQuestTitle(selected) + " 이미지 " + (index + 1) })}><img src={image} alt={getQuestTitle(selected) + " 이미지 " + (index + 1)} /></button>)}</div></section>}</section>; }
          if (section.title.toLowerCase() === "rewards") {
            const rewardContent = splitQuestRewardText(text);
            return <section key={section.title} className="quest-rewards-section"><h3>{heading}<small className={translatedSection ? "quest-translation-mark" : "quest-source-mark"}>{sourceLabel}</small></h3><div className="quest-reward-lines">{rewardContent.rewards.map((line, index) => <p className="quest-reward-line" key={`${selected.id}-reward-${index}`}>{line}</p>)}{rewardContent.dialogue && <p className="quest-reward-dialogue">{rewardContent.dialogue}</p>}</div></section>;
          }
          return <section key={section.title}><h3>{heading}<small className={translatedSection ? "quest-translation-mark" : "quest-source-mark"}>{sourceLabel}</small></h3><div>{text.split("\n").map((line, index) => line.trim() ? <p key={`${section.title}-${index}`}>{line.trim()}</p> : null)}</div></section>;
        })}</div>
        {(() => { const mode = profile.prestigeMode === "PVE" ? "pve" : "pvp"; const submitGroups = (selected.customSubmitGroups ?? questSubmitData.modes[mode].find((entry) => entry.questId === selected.id)?.groups.filter((group) => group.type === "giveItem"))?.map((group, index) => ({ group, index })) ?? []; return submitGroups.length ? <section className="quest-submit-items"><h3>아이템 제출 체크<small>체크하면 보유 수량에서 차감됩니다. 체크를 해제하면 복원됩니다.</small></h3>{submitGroups.map(({ group, index }) => { const key = `${selected.id}:${index}`; const saved = submittedQuestItems[key]; const chosenItem = saved?.item ?? questSubmitChoices[key] ?? group.items[0]; return <label className="quest-submit-item" key={key}><input type="checkbox" checked={!!saved} onChange={(event) => submitQuestItem(key, chosenItem, group.count, group.foundInRaid, event.target.checked)} /><span>{group.label && <strong className="quest-submit-label">{group.label}: </strong>}{group.items.length > 1 ? <select value={chosenItem} disabled={!!saved} onChange={(event) => { const next = { ...questSubmitChoices, [key]: event.target.value }; setQuestSubmitChoices(next); localStorage.setItem("fieldnote.questSubmitChoices", JSON.stringify(next)); }}>{group.items.map((item) => <option key={item} value={item}>{questItemNames[item] ?? item}</option>)}</select> : questItemNames[chosenItem] ?? chosenItem}</span><b>{group.count}개{group.foundInRaid ? " · 인레이드" : ""}</b></label>; })}</section> : null; })()}
        {editorQuest && <QuestEditorModal key={editorQuest.id} quest={editorQuest} quests={payload?.quests ?? []} mode={profile.prestigeMode} itemNames={questItemNames} itemSearchNames={questItemSearchNames} onCancel={() => setEditorQuest(null)} onSave={(edit) => saveQuestEditor(editorQuest, edit)} />}
        <div className="quest-source-links"><a className="quest-source" href={selected.url} target="_blank" rel="noreferrer" onClick={(event) => { if (isTauri()) { event.preventDefault(); void openUrl(selected.url).catch((reason) => console.error("Failed to open quest wiki page", reason)); } }}>영문 위키 보기 ↗</a><a className="quest-source" href={koreanQuestWikiSearchUrl(selected)} target="_blank" rel="noreferrer" onClick={(event) => { if (isTauri()) { event.preventDefault(); void openUrl(koreanQuestWikiSearchUrl(selected)).catch((reason) => console.error("Failed to open Korean quest wiki search", reason)); } }}>한글 위키 보기 ↗</a></div>
      </> : <p className="quest-empty">왼쪽 목록에서 퀘스트를 선택하세요.</p>}</article>
    </section>}
    {categoryManagerOpen && payload && trader !== "All traders" && <QuestCategoryManagerModal trader={trader} quests={payload.quests} onClose={() => setCategoryManagerOpen(false)} onSave={(changes) => { saveQuestChainChanges(changes); setCategoryManagerOpen(false); }} />}{chainManagerOpen && payload && trader !== "All traders" && <QuestChainManagerModal trader={trader} quests={payload.quests} onClose={() => setChainManagerOpen(false)} onSave={saveQuestChainChanges} />}{payload && <footer className="quest-license"><span>{payload.attribution} 퀘스트 정보는 영문 원문을 바탕으로 번역했습니다.</span><span><a href={payload.sourceUrl} target="_blank" rel="noreferrer">위키 분류 페이지 ↗</a> · <a href={payload.terminologySourceUrl} target="_blank" rel="noreferrer">게임 용어 출처 ↗</a>{payload.contentTranslationUrl && <> · <a href={payload.contentTranslationUrl} target="_blank" rel="noreferrer">번역 도구 ↗</a></>} · <a href={payload.licenseUrl} target="_blank" rel="noreferrer">{payload.license} ↗</a></span></footer>}
    {storySaveError && <div className="quest-error" role="alert">{storySaveError}</div>}
    {expandedQuestImage && <div className="quest-image-lightbox" role="dialog" aria-modal="true" aria-label="퀘스트 이미지 확대" onMouseDown={(event) => { if (event.target === event.currentTarget) setExpandedQuestImage(null); }} onKeyDown={(event) => { if (event.key === "Escape") setExpandedQuestImage(null); }}><button type="button" className="quest-image-lightbox-close" aria-label="이미지 닫기" onClick={() => setExpandedQuestImage(null)}><X size={20} /></button><img src={expandedQuestImage.src} alt={expandedQuestImage.alt} /></div>}
    {storyEditorChapter && (() => { const chapter = mainStoryChapters.find((item) => item.title === storyEditorChapter); if (!chapter) return null; const edit = normalizeStoryChapterEdit(storyChapterEdits[chapter.title], chapter.title); const initial = chapter.title === "The Ticket" ? { ...(edit ?? { description: chapter.description, steps: storyChapterGuides[chapter.title] ?? [] }), ticketEndingBranch: ticketEnding } : edit ?? { description: chapter.description, steps: storyChapterGuides[chapter.title] ?? [] }; return <StoryChapterEditorModal chapter={chapter.title} initial={initial} onCancel={() => setStoryEditorChapter(null)} onSave={(value) => saveStoryChapterEdit(chapter.title, value)} />; })()}
  </div>;
}

type TraderThreshold = { level: number; rep: number; sales: number };
const traderThresholds: Record<string, TraderThreshold[]> = Object.fromEntries(Object.entries(traderLoyaltyWiki.levels).map(([name, trader]) => [name, trader.levels]));
const traderSalesCurrency: Record<string, string> = Object.fromEntries(Object.entries(traderLoyaltyWiki.levels).filter(([name]) => !["Fence", "Ref"].includes(name)).map(([name]) => [name, name === "Peacekeeper" ? "$" : "\u20BD"]));
function traderLevel(trader: string, rep: number, playerLevel: number, sales: number): number | null {
  if (trader === "BTR Driver" || trader === "Lightkeeper") return null;
  if (trader === "Fence") return rep >= 6 ? 4 : 1;
  const thresholds = traderThresholds[trader] ?? [];
  let current = 1;
  thresholds.forEach((threshold, index) => {
    if (playerLevel >= threshold.level && rep >= threshold.rep && sales >= threshold.sales) current = index + 2;
  });
  return current;
}
function traderLevelLabel(trader: string, profile: PlayerProfile) {
  const level = traderLevel(trader, profile.traderRep[trader] ?? 0, profile.level, profile.traderSales[trader] ?? 0);
  return level === null ? "특수 상인" : `LL${level}`;
}

const traderOrder = ["Prapor", "Therapist", "Fence", "Skier", "Peacekeeper", "Mechanic", "Ragman", "Jaeger", "Ref", "BTR Driver", "Lightkeeper"];

type PrestigeRequirement = { level: number; skills: Record<string, number>; hideout: Record<string, number>; checks: string[] };
const prestigeCheckNames: Record<string, string> = { newBeginning: "Ragman 퀘스트: New Beginning", tour: "스토리 챕터: Tour", fallingSkies: "퀘스트/스토리: Falling Skies", ticketFromTarkov: "스토리 챕터: Obtain the Ticket from Tarkov", collector: "퀘스트: Collector", theyAreAlreadyHere: "스토리 챕터: They Are Already Here", theTicket: "스토리 챕터: The Ticket" };
function getPrestigeRequirement(mode: "PVP" | "PVE", stage: number): PrestigeRequirement {
  const requirements: PrestigeRequirement[] = [];
  for (let current = 1; current <= 6; current++) {
    const level = current === 1 ? mode === "PVE" ? 15 : 25 : current === 2 ? mode === "PVE" ? 25 : 30 : current === 3 ? 35 : current === 4 ? 40 : 47;
    const skills: Record<string, number> = current === 1 ? {} : current <= 3 ? { strength: 10, endurance: 10, charisma: 7 } : current === 4 ? { strength: 15, endurance: 15, charisma: 12 } : { strength: 20, endurance: 20, charisma: 20 };
    const hideout: Record<string, number> = current === 1 && mode === "PVE" ? {} : current <= 4 ? { intelligence_center: 1, nutrition_unit: 2, rest_space: 2 } : { intelligence_center: 2, security: 3, rest_space: 3 };
    let checks: string[] = [];
    if (current === 1) checks = mode === "PVP" ? ["newBeginning"] : [];
    if (current === 2) checks = ["newBeginning", "tour"];
    if (current === 3) checks = ["newBeginning", "tour", "fallingSkies"];
    if (current === 4) checks = ["newBeginning", "tour", "ticketFromTarkov"];
    if (current === 5) checks = ["newBeginning", "tour", "collector", "theyAreAlreadyHere", "ticketFromTarkov"];
    if (current === 6) checks = ["newBeginning", "collector", "theTicket"];
    requirements.push({ level, skills, hideout, checks });
  }
  return requirements[stage - 1] ?? requirements[5];
}

function SkillsPage({ profile, updateProfile }: { profile: PlayerProfile; updateProfile: (value: PlayerProfile) => void }) {
  const [masteryName, setMasteryName] = useState("");
  const [selectedSkill, setSelectedSkill] = useState<(typeof skillCatalog)[number] | null>(null);
  const updateSkill = (id: string, level: number) => updateProfile({ ...profile, skills: { ...profile.skills, [id]: Math.min(51, Math.max(0, level)) } });
  const updateMastery = (id: string, level: number) => updateProfile({ ...profile, weaponMastery: { ...profile.weaponMastery, [id]: Math.min(3, Math.max(0, level)) } });
  const groups = ["Physical", "Combat", "Practical", "Mental", "Other"];
  return <div className="page-content skills-page"><div className="page-heading"><div><div className="eyebrow"><span className="live-dot" /> OPERATIVE SKILLS</div><h1>캐릭터 <em>스킬</em></h1><p>스킬 레벨은 0~51로 기록하며, 51은 화면에서 마스터로 표시합니다. 데이터는 SQLite와 이 기기에 저장됩니다.</p></div><span className="tag">{skillCatalog.length} SKILLS</span></div>
    {groups.map((group) => <section className={`panel skill-group ${group === "Other" ? "supplemental-skills" : ""}`} key={group}><div className="panel-heading"><div><span className="eyebrow">{group.toUpperCase()}</span><h3>{group === "Physical" ? "신체" : group === "Mental" ? "정신" : group === "Combat" ? "전투" : group === "Practical" ? "실용" : "추가 API 데이터"} 스킬</h3>{group === "Other" && <p className="field-hint">현재 인게임 스킬 목록에는 없는 Tarkov.dev 기술 데이터입니다.</p>}</div></div><div className="skill-grid">{skillCatalog.filter((skill) => skill.category === group).map((skill) => { const level = profile.skills[skill.id] ?? 0; return <div className="skill-card" key={skill.id}><button type="button" className="skill-card-info" onClick={() => setSelectedSkill(skill)}><img src={skillIconPath(skill)} alt="" loading="lazy" /><span>{skill.name}</span><b>{level === 51 ? "마스터" : level}</b></button><input aria-label={`${skill.name} 스킬 레벨`} type="number" min={0} max={51} value={level} onChange={(event) => updateSkill(skill.id, Number(event.target.value) || 0)} /></div>; })}</div></section>)}
    <section className="panel skill-group"><div className="panel-heading"><div><span className="eyebrow">WEAPON MASTERY</span><h3>무기 숙련도</h3></div></div><p className="field-hint">무기별 숙련도는 0~3으로 기록합니다. 목록 이름은 인게임 표기를 입력하세요.</p><div className="mastery-add"><input value={masteryName} placeholder="예: AK-74" onChange={(event) => setMasteryName(event.target.value)} /><button type="button" onClick={() => { const name = masteryName.trim(); if (name && !(name in profile.weaponMastery)) updateMastery(name, 0); setMasteryName(""); }}>무기 추가</button></div><div className="mastery-list">{Object.entries(profile.weaponMastery).sort(([a], [b]) => a.localeCompare(b)).map(([weapon, level]) => <label key={weapon}><span>{weapon}</span><input aria-label={`${weapon} 숙련도`} type="number" min={0} max={3} value={level} onChange={(event) => updateMastery(weapon, Number(event.target.value) || 0)} /><button type="button" aria-label={`${weapon} 제거`} onClick={() => { const next = { ...profile.weaponMastery }; delete next[weapon]; updateProfile({ ...profile, weaponMastery: next }); }}>×</button></label>)}</div></section>
    {selectedSkill && (() => { const level = profile.skills[selectedSkill.id] ?? 0; const detail = getSkillDetails(selectedSkill); return <div className="skill-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedSkill(null); }}><section className="skill-modal" role="dialog" aria-modal="true" aria-labelledby="skill-modal-title"><button type="button" className="skill-modal-close" aria-label="닫기" onClick={() => setSelectedSkill(null)}>×</button><header><img src={skillIconPath(selectedSkill)} alt="" /><div><span className="eyebrow">{selectedSkill.category.toUpperCase()} SKILL</span><h2 id="skill-modal-title">{selectedSkill.name}</h2><p>현재 레벨 {level === 51 ? "마스터" : level} / 51</p></div></header><section><span className="eyebrow">CURRENT LEVEL EFFECT</span><h3>현재 레벨 효과</h3><p>{detail.atLevel ? detail.atLevel(level) : detail.effect}</p></section><section><span className="eyebrow">NEXT LEVEL</span><h3>다음 레벨 효과</h3><p>{level >= 51 ? "이미 최대 레벨입니다." : `레벨 ${level + 1}에서 적용되는 효과입니다. ${detail.atLevel ? detail.atLevel(Math.min(level + 1, 51)) : detail.effect}`}</p></section><section><span className="eyebrow">ELITE BONUS</span><h3>마스터 효과</h3><p>{detail.elite}</p></section><section><span className="eyebrow">HOW TO LEVEL</span><h3>스킬 획득 방법</h3><p>{detail.train}</p></section><a href={skillWikiUrl(selectedSkill)} target="_blank" rel="noreferrer">공식 위키에서 자세히 보기 ↗</a></section></div>; })()}
  </div>;
}

function ProfilePage({ profile, updateProfile, completedQuests, setCompletedQuests, setCompletedAt, resetProfile }: { profile: PlayerProfile; updateProfile: (value: PlayerProfile) => void; completedQuests: Set<number>; setCompletedQuests: (value: Set<number>) => void; setCompletedAt: (value: Record<number, number>) => void; resetProfile: () => void }) {
  const [experienceDelta, setExperienceDelta] = useState(0);
  const setPlayerName = (name: string) => updateProfile({ ...profile, name });
  const updateRep = (trader: string, value: number) => updateProfile({ ...profile, traderRep: { ...profile.traderRep, [trader]: value } });
  const updateSales = (trader: string, value: number) => updateProfile({ ...profile, traderSales: { ...profile.traderSales, [trader]: Math.max(0, value) } });
  const xpProgress = getPlayerExperienceProgress(profile.experience);
  return <div className="page-content profile-page"><div className="page-heading"><div><div className="eyebrow"><span className="live-dot" /> OPERATIVE DOSSIER</div><h1>오퍼레이터 <em>프로필</em></h1><p>PMC 레벨, 프레스티지, 상인 평판과 퀘스트 진행 상황을 관리합니다.</p></div><button className="reset-profile" onClick={() => { if (window.confirm("퀘스트 완료와 목표 진행도, 스토리 진행 상태, 레벨, 스킬, 상인 평판, 은신처와 루블을 초기화할까요? 프레스티지 단계는 유지됩니다.")) resetProfile(); }}>프로필 초기화</button></div>
    <section className="profile-banner"><div className="profile-emblem"><Shield size={52} strokeWidth={1.2} /><span>{profile.faction === "USEC" ? "U" : "B"}</span></div><div className="profile-identity"><span className="eyebrow">{profile.faction === "USEC" ? "UNITED SECURITY" : "BEAR"}</span><h2>{profile.name}</h2><p>민간 군사 기업 오퍼레이터 <span>·</span> 등록일 2026.06.14</p></div><span className="level-badge">LVL <b>{profile.level}</b></span><span className="level-badge">PRESTIGE <b>{profile.prestige}</b></span></section>
    <div className="profile-columns"><section className="panel profile-details"><div className="panel-heading"><div><span className="eyebrow">PERSONAL DATA</span><h3>기본 정보</h3></div><UserRound size={18} className="panel-icon" /></div><label className="form-label">오퍼레이터 호출명</label><div className="input-wrap"><input value={profile.name} maxLength={20} onChange={(event) => setPlayerName(event.target.value)} /><span>{profile.name.length}/20</span></div><p className="field-hint">변경 사항은 자동 저장됩니다.</p><label className="form-label">플레이 모드</label><select className="edition-select" value={profile.prestigeMode} onChange={(event) => updateProfile({ ...profile, prestigeMode: event.target.value as "PVP" | "PVE" })}><option value="PVE">PvE</option><option value="PVP">PvP</option></select><p className="field-hint">퀘스트, 플리마켓, 프레스티지 조건에 적용됩니다.</p><label className="form-label">진영</label><select className="edition-select" value={profile.faction} onChange={(event) => updateProfile({ ...profile, faction: event.target.value as "USEC" | "BEAR" })}><option value="USEC">USEC</option><option value="BEAR">BEAR</option></select><p className="field-hint">선택한 진영이 프로필에 자동 저장됩니다.</p><label className="form-label">게임 에디션</label><select className="edition-select" value={profile.edition} onChange={(event) => { const edition = event.target.value as GameEdition; updateProfile({ ...profile, edition, hideout: { ...profile.hideout, stash: Math.max(profile.hideout.stash ?? 0, editionStashLevel(edition)) } }); }}>{gameEditions.map((edition) => <option key={edition.id} value={edition.id}>{edition.name} · 창고 {edition.stashLevel}단계 (10×{edition.cells / 10})</option>)}</select><p className="field-hint">에디션의 기본 창고 단계를 은신처에 반영합니다.</p><div className="profile-input-row"><label>PMC 레벨<output>{profile.level}</output></label><label>프레스티지 단계<output>{profile.prestige} / 6</output></label></div><div className="profile-xp"><div className="profile-xp-heading"><strong>누적 경험치</strong><b>{profile.experience.toLocaleString()} XP</b></div><div className="profile-xp-track" role="progressbar" aria-label="다음 레벨 경험치 진행도" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xpProgress.progress * 100)}><span style={{ width: `${xpProgress.progress * 100}%` }} /></div><p className="field-hint">{profile.level === 79 ? "최고 레벨입니다." : `${xpProgress.experienceIntoLevel.toLocaleString()} / ${(xpProgress.nextLevelExperience - xpProgress.currentLevelExperience).toLocaleString()} XP · 다음 레벨까지 ${xpProgress.experienceToNextLevel.toLocaleString()} XP`}</p><label>경험치 변동량 (± XP)<input type="number" step={1} value={experienceDelta} onChange={(event) => setExperienceDelta(Number(event.target.value) || 0)} /></label><button className="save-button" disabled={experienceDelta === 0} onClick={() => { const value = Math.min(MAX_PLAYER_EXPERIENCE, Math.max(0, profile.experience + Math.trunc(experienceDelta))); updateProfile({ ...profile, experience: value, level: playerLevelForExperience(value) }); setExperienceDelta(0); }}>변동 적용 <span>→</span></button><p className="field-hint">양수는 경험치를 더하고, 음수는 차감합니다.</p></div><div className="detail-divider" /><div className="detail-line"><span>완료 퀘스트</span><b>{completedQuests.size}개</b></div><p className="field-hint">영문 위키 기준으로 PMC 레벨, 상인 평판, 누적 거래액을 함께 계산합니다.</p></section>
      <section className="panel profile-traders"><div className="panel-heading"><div><span className="eyebrow">LOYALTY LEVELS</span><h3>상인 평판 및 등급</h3></div><Users size={18} className="panel-icon" /></div><div className="trader-table">{traderOrder.map((trader) => { const rep = profile.traderRep[trader] ?? 0; const levels = traderThresholds[trader] ?? []; const current = traderLevel(trader, rep, profile.level, profile.traderSales[trader] ?? 0); const next = current === null ? undefined : levels[current - 1]; const condition = trader === "Fence" ? "스캐브 카르마 6.00 필요" : trader === "Lightkeeper" ? "평판은 거래 등급에 사용되지 않음" : trader === "BTR Driver" ? "일반 등급 없음 · Savior 엔딩은 0.40 필요" : next ? "다음 LL 조건: 레벨 " + next.level + " · 평판 " + next.rep.toFixed(2) + (traderSalesCurrency[trader] ? " · 거래액 " + next.sales.toLocaleString() + " " + traderSalesCurrency[trader] : "") : "최고 등급"; return <div className="trader-row" key={trader}><div className="trader-name"><strong>{toKoreanTrader(trader)} <span>{current === null ? "N/A" : "LL" + current}</span></strong><small>{condition}{trader === "Fence" ? " · 평판은 스캐브 카르마와 연동" : ""}</small></div><label>평판<input aria-label={`${toKoreanTrader(trader)} 평판`} type="number" step="0.01" value={rep} onChange={(event) => updateRep(trader, Number(event.target.value) || 0)} /></label>{traderSalesCurrency[trader] && (<label>누적 거래액 ({traderSalesCurrency[trader]})<input aria-label={"Sales for " + trader} type="number" min={0} step={1000} value={profile.traderSales[trader] ?? 0} onChange={(event) => updateSales(trader, Number(event.target.value) || 0)} /></label>)}</div>; })}</div><p className="field-hint">영문 위키의 상인별 평판·레벨·거래액 기준을 적용합니다. Fence 평판은 스캐브 카르마입니다.</p></section></div>
    <PrestigePanel profile={profile} updateProfile={updateProfile} setCompletedQuests={setCompletedQuests} setCompletedAt={setCompletedAt} />
    <footer className="page-footer"><span>FIELDNOTE INTELLIGENCE SYSTEM</span><span>프로필과 상인 평판은 이 기기에 저장됩니다.</span></footer></div>;
}

function PrestigePanel({ profile, updateProfile, setCompletedQuests, setCompletedAt }: { profile: PlayerProfile; updateProfile: (value: PlayerProfile) => void; setCompletedQuests: (value: Set<number>) => void; setCompletedAt: (value: Record<number, number>) => void }) {
  const stage = profile.prestige < 6 ? profile.prestige + 1 : 7;
  const activeStage = Math.min(stage, 6);
  const req = getPrestigeRequirement(profile.prestigeMode, activeStage);
  const retained = profile.prestigeMode === "PVE" ? [10, 20, 30, 40, 50, 50][activeStage - 1] : [5, 10, 15, 20, 25, 30][activeStage - 1];
  const checks: { key: string; label: string; complete: boolean; hideoutId?: string; manualKey?: string }[] = [
    { key: "level", label: `PMC 레벨 ${req.level}`, complete: profile.level >= req.level },
    ...Object.entries(req.skills).map(([id, level]) => ({ key: `skill:${id}`, label: `${skillCatalog.find((skill) => skill.id === id)?.name ?? id} ${level}`, complete: (profile.skills[id] ?? 0) >= level })),
    ...Object.entries(req.hideout).map(([id, level]) => ({ key: `hideout:${id}`, hideoutId: id, label: `${id.replaceAll("_", " ")} ${level}단계`, complete: (profile.hideout[id] ?? 0) >= level })),
    ...req.checks.map((key) => ({ key: `manual:${key}`, manualKey: key, label: prestigeCheckNames[key], complete: profile.prestigeChecks[`${stage}.${key}`] === true })),
  ];
  const ready = stage <= 6 && checks.every((check) => check.complete);
  const setCheck = (key: string, value: boolean) => updateProfile({ ...profile, prestigeChecks: { ...profile.prestigeChecks, [`${stage}.${key}`]: value } });
  const prestige = () => {
    if (!ready || !window.confirm(`프레스티지 ${stage} 승급을 실행할까요? 퀘스트, 상인 평판, PMC 레벨, 루블, 은신처는 초기화되고 스킬과 무기 숙련도의 ${retained}%만 유지됩니다.`)) return;
    const skills = Object.fromEntries(Object.entries(profile.skills).map(([id, level]) => [id, Math.floor(level * retained / 100)]));
    const charismaId = "charisma";
    skills[charismaId] = Math.min(51, (skills[charismaId] ?? 0) + 1);
    const weaponMastery = Object.fromEntries(Object.entries(profile.weaponMastery).map(([key, level]) => [key, Math.floor(level * retained / 100)]));
    updateProfile({ ...profile, level: 1, experience: 0, prestige: stage, traderRep: {}, traderSales: {}, skills, weaponMastery, stashRoubles: 0, hideout: { stash: editionStashLevel(profile.edition) }, prestigeChecks: {} });
    setCompletedQuests(new Set());
    localStorage.setItem("fieldnote.completedQuests", "[]");
    setCompletedAt({});
    localStorage.setItem(COMPLETED_QUEST_AT_KEY, "{}");
  };
  return <section className="panel prestige-panel"><div className="panel-heading"><div><span className="eyebrow">PRESTIGE PROGRESSION</span><h3>프레스티지 {stage <= 6 ? `${stage} 승급 조건` : "최고 단계"}</h3></div><span className="tag">현재 {profile.prestige} 단계</span></div>
    <div className="prestige-config"><span>루블 조건은 승급 요건에서 제외 · 승급 후 스킬·무기 숙련도 유지: {retained}% · 카리스마 +1</span></div>
    <div className="prestige-checklist">{checks.map((check) => <div className={`prestige-check ${check.complete ? "complete" : ""}`} key={check.key}><span>{check.complete ? "✓" : "○"}</span><strong>{check.label}</strong>{check.hideoutId && <input type="number" min={0} max={3} aria-label={check.label} value={profile.hideout[check.hideoutId] ?? 0} onChange={(event) => updateProfile({ ...profile, hideout: { ...profile.hideout, [check.hideoutId!]: Number(event.target.value) || 0 } })} />}{check.manualKey && <input type="checkbox" checked={check.complete} onChange={(event) => setCheck(check.manualKey!, event.target.checked)} />}</div>)}</div>
    {stage <= 6 ? <button className="prestige-button" disabled={!ready} onClick={prestige}>{ready ? `프레스티지 ${stage} 실행` : `조건 ${checks.filter((check) => check.complete).length} / ${checks.length} 충족`}</button> : <p className="field-hint">모든 프레스티지 단계를 완료했습니다.</p>}
    <p className="field-hint">승급하면 PMC 레벨·퀘스트·상인 평판·은신처·루블을 초기화하고, 해당 단계의 유지 비율만큼 스킬과 웨폰 마스터링을 남깁니다.</p>
  </section>;
}
type InjectorRecord = { id: string; name: string; normalizedName: string; icon: string; wikiLink: string; useTime: number; cures: string[]; painkillerDuration?: number; effects: { type: string; skill?: string; value: number; percent: boolean; duration: number; delay: number; chance: number }[] };

function InjectorsPage() {
  const [injectors, setInjectors] = useState<InjectorRecord[]>([]);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => { fetch("/injectors.json").then((response) => response.json()).then(setInjectors).catch(() => setInjectors([])); }, []);
  const filtered = injectors.filter((item) => `${item.name} ${item.normalizedName}`.toLowerCase().includes(query.toLowerCase()));
  const selected = filtered.find((item) => item.id === selectedId) ?? filtered[0];
  const maxDuration = (item: InjectorRecord) => Math.max(0, ...item.effects.map((effect) => effect.duration));
  const effectName = (effect: InjectorRecord["effects"][number]) => {
    const names: Record<string, string> = { HealthRate: "체력 회복", EnergyRate: "에너지 회복", HydrationRate: "수분 회복", MaxStamina: "최대 스태미나", StaminaRate: "스태미나 회복", WeightLimit: "무게 한도", HandsTremor: "손 떨림", QuantumTunnelling: "양자 터널링", BodyTemperature: "체온", Painkiller: "진통 효과", Pain: "통증", Antidote: "해독", Removeallbloodlosses: "출혈 제거", Skill: `${({ Endurance: "지구력", Strength: "근력", Attention: "주의력", Perception: "탐색력", Metabolism: "대사", Health: "건강", Vitality: "활력", Immunity: "면역", StressResistance: "스트레스 저항" } as Record<string, string>)[effect.skill ?? ""] ?? effect.skill ?? "스킬"}` };
    return names[effect.type] ?? effect.type;
  };
  return <section className="page-content injector-page"><header className="page-heading"><div><span className="eyebrow">FIELD MEDICINE / STIMULANTS</span><h1>주사기 정보</h1><p>주사기별 지속 시간과 주요 효과를 확인합니다.</p></div><label className="injector-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="주사기 검색" /></label></header>
    <div className="injector-layout"><div className="injector-grid">{filtered.map((item) => <button key={item.id} className={`injector-card ${selected?.id === item.id ? "selected" : ""}`} onClick={() => setSelectedId(item.id)}><img src={item.icon} alt="" /><span><small>INJECTOR</small><strong>{item.name}</strong><em>효과 {item.effects.length}개 · 지속시간 {maxDuration(item)}초</em></span></button>)}{filtered.length === 0 && <div className="injector-empty">검색 결과가 없습니다.</div>}</div>
      {selected && <aside className="injector-detail"><div className="injector-detail-head"><img src={selected.icon} alt="" /><div><span className="eyebrow">INJECTOR PROFILE</span><h2>{selected.name}</h2><small>지속시간 {maxDuration(selected)}초</small></div></div>{selected.cures.length > 0 && <div className="injector-cures"><span className="eyebrow">상태 효과</span><p>{selected.cures.map((cure) => cure === "Pain" ? `진통 효과 지속시간 ${selected.painkillerDuration ?? 0}초` : ({ Contusion: "타박상", LightBleeding: "경출혈", HeavyBleeding: "중출혈", Intoxication: "중독" } as Record<string, string>)[cure] ?? cure).join(" · ")}</p></div>}<div className="injector-effects"><span className="eyebrow">효과 및 지속 시간</span>{selected.effects.map((effect, index) => <div className="injector-effect" key={`${effect.type}-${effect.skill ?? ""}-${index}`}><span>{effectName(effect)}<small>{effect.delay > 0 ? `${effect.delay}초 후 · ` : ""}{effect.duration}초</small></span><b>{effect.type === "Painkiller" ? "" : <>{effect.type === "Skill" ? "+" : effect.value > 0 ? "+" : ""}{effect.value}{effect.percent ? "%" : effect.type === "Skill" ? "레벨" : ""}</>}</b></div>)}</div><a className="injector-wiki" href={selected.wikiLink} target="_blank" rel="noreferrer">영문 위키에서 보기 <span>↗</span></a></aside>}
    </div><footer className="page-footer"><span>아이템 효과 데이터: Tarkov.dev</span><span>{injectors.length}종 등록</span></footer></section>;
}

type AmmoRecord = { id: string; name: string; icon: string; wikiLink: string; caliber?: string; damage: number; armorDamage: number; penetrationPower: number; initialSpeed: number; fragmentationChance: number; accuracyModifier?: number; recoilModifier?: number; heatFactor?: number; acquisition?: { shop: boolean; craft: boolean; flea: boolean } };

function BallisticsPage() {
  const [ammo, setAmmo] = useState<AmmoRecord[]>([]);
  const [query, setQuery] = useState("");
  const [acquisitionFilter, setAcquisitionFilter] = useState<"all" | "craft-shop-flea" | "craft-shop" | "shop">("all");
  const [caliberFilter, setCaliberFilter] = useState("all");
  const [sort, setSort] = useState<"penetrationPower" | "damage" | "initialSpeed" | "caliber">("penetrationPower");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  useEffect(() => { fetch("/ammo.json").then((response) => response.json()).then(setAmmo).catch(() => setAmmo([])); }, []);
  const displayName = (value: string) => value.replace(/-(?:556x45|545x39|762x39|762x51|762x54r|9x19|9x18|9x39|366tkm|12x70|20x70|127x55|300blk|86x70|46x30|57x28|9x21)[^-]*/i, "").split("-").map((part) => part.toUpperCase() === "fmj" ? "FMJ" : part[0]?.toUpperCase() + part.slice(1)).join(" ");
  const calibers = Array.from(new Set(ammo.map((item) => item.caliber).filter((value): value is string => !!value))).sort((a, b) => a.localeCompare(b));
  const caliberName = (value: string) => value.replace(/^Caliber/, "").replace(/(\d)(x)(\d)/i, "$1×$3");
  const filtered = ammo.filter((item) => (acquisitionFilter === "all" || (acquisitionFilter === "craft-shop-flea" ? item.acquisition?.shop || item.acquisition?.craft || item.acquisition?.flea : acquisitionFilter === "craft-shop" ? item.acquisition?.shop || item.acquisition?.craft : item.acquisition?.shop)) && (caliberFilter === "all" || item.caliber === caliberFilter) && `${item.name} ${displayName(item.name)} ${item.caliber ?? ""}`.toLowerCase().includes(query.toLowerCase())).sort((a, b) => sort === "caliber" ? (a.caliber ?? "").localeCompare(b.caliber ?? "") || displayName(a.name).localeCompare(displayName(b.name)) : b[sort] - a[sort]);
  const selected = filtered.find((item) => item.id === selectedId) ?? filtered[0];
  return <section className="page-content ballistics-page"><header className="page-heading"><div><span className="eyebrow">AMMUNITION / BALLISTICS</span><h1>탄도학</h1><p>탄약의 피해량, 관통력, 방탄 피해, 탄속을 비교합니다.</p></div><label className="ballistics-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="탄약 검색" /></label></header>
    <div className="ballistics-controls"><label>획득 방법<select value={acquisitionFilter} onChange={(event) => setAcquisitionFilter(event.target.value as typeof acquisitionFilter)}><option value="all">모든 탄</option><option value="craft-shop">제작 + 상점</option><option value="craft-shop-flea">제작 + 플리마켓 + 상점</option><option value="shop">상점</option></select></label><label>탄종 필터<select value={caliberFilter} onChange={(event) => setCaliberFilter(event.target.value)}><option value="all">전체 탄종</option>{calibers.map((caliber) => <option key={caliber} value={caliber}>{caliberName(caliber)}</option>)}</select></label><label>정렬<select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="penetrationPower">관통력</option><option value="damage">피해량</option><option value="initialSpeed">탄속</option><option value="caliber">탄종</option></select></label><span className="ballistics-count">{filtered.length}발</span></div>
    <div className="ballistics-layout"><div className="ballistics-table-wrap"><table className="ballistics-table"><thead><tr><th>탄약</th><th>피해량</th><th>방탄 피해</th><th>관통력</th><th>초속</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id} onClick={() => setSelectedId(item.id)} className={selected?.id === item.id ? "selected" : ""}><td><span className="ammo-name"><img src={item.icon} alt="" /><span><strong>{displayName(item.name)}</strong></span></span></td><td>{item.damage}</td><td>{item.armorDamage}</td><td className="ammo-penetration">{item.penetrationPower}</td><td>{item.initialSpeed} m/s</td></tr>)}</tbody></table>{filtered.length === 0 && <div className="injector-empty">검색 결과가 없습니다.</div>}</div>
      {selected && <aside className="ammo-detail"><div className="ammo-detail-head"><img src={selected.icon} alt="" /><div><span className="eyebrow">AMMUNITION DETAIL</span><h2>{displayName(selected.name)}</h2></div></div><div className="ammo-stats"><div><span>피해량</span><b>{selected.damage}</b></div><div><span>방탄 피해</span><b>{selected.armorDamage}</b></div><div><span>관통력</span><b>{selected.penetrationPower}</b></div><div><span>탄속</span><b>{selected.initialSpeed} m/s</b></div><div><span>파편화 확률</span><b>{Math.round(selected.fragmentationChance * 100)}%</b></div>{selected.recoilModifier !== undefined && selected.recoilModifier !== 0 && <div><span>반동 변경</span><b>{selected.recoilModifier > 0 ? "+" : ""}{Math.round(selected.recoilModifier * 100)}%</b></div>}{selected.accuracyModifier !== undefined && selected.accuracyModifier !== 0 && <div><span>정확도 변경</span><b>{selected.accuracyModifier > 0 ? "+" : ""}{Math.round(selected.accuracyModifier * 100)}%</b></div>}{selected.heatFactor !== undefined && selected.heatFactor !== 1 && <div><span>발열 변경</span><b>{selected.heatFactor > 1 ? "+" : ""}{Math.round((selected.heatFactor - 1) * 100)}%</b></div>}</div><a className="injector-wiki" href={selected.wikiLink} target="_blank" rel="noreferrer">영문 위키에서 보기 <span>↗</span></a></aside>}
    </div><footer className="page-footer"><span>탄약 데이터: Tarkov.dev</span><span>{ammo.length}종 등록 · 정렬은 선택한 수치 기준</span></footer></section>;
}

type FleaItem = { id: string; name: string; normalizedName: string; iconLink?: string; lastLowPrice?: number; traderHighPrice?: number; avg24hPrice?: number; low24hPrice?: number; high24hPrice?: number; lastOfferCount?: number; updated?: string; minLevelForFlea?: number };
function isJsonRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function fleaItemsFromPayload(payload: unknown, names: Record<string, string>): FleaItem[] {
  const root = isJsonRecord(payload) && isJsonRecord(payload.data) ? payload.data : payload;
  const rawItems = isJsonRecord(root) && root.items !== undefined ? root.items : root;
  const rows: [string, unknown][] = Array.isArray(rawItems)
    ? rawItems.map((item, index) => [String(index), item])
    : isJsonRecord(rawItems) ? Object.entries(rawItems) : [];
  return rows.flatMap(([key, value]) => {
    if (!isJsonRecord(value)) return [];
    const id = typeof value.id === "string" ? value.id : key;
    const normalizedName = typeof value.normalizedName === "string" ? value.normalizedName : id;
    const rawName = typeof value.name === "string" ? value.name : "";
    const translatedName = names[rawName] ?? rawName;
    const name = translatedName && !translatedName.endsWith(" Name") ? translatedName : normalizedName.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    const item = value as Partial<FleaItem>;
    const traderHighPrice = Array.isArray(value.sellToTrader) ? value.sellToTrader.reduce((highest, offer) => isJsonRecord(offer) ? Math.max(highest, Number(offer.priceRUB) || 0) : highest, 0) : 0;
    return [{ id, name, normalizedName, iconLink: typeof item.iconLink === "string" ? item.iconLink : `/images/items/${id}.webp`, lastLowPrice: Number(item.lastLowPrice) || 0, traderHighPrice, avg24hPrice: Number(item.avg24hPrice) || 0, low24hPrice: Number(item.low24hPrice) || 0, high24hPrice: Number(item.high24hPrice) || 0, lastOfferCount: Number(item.lastOfferCount) || 0, updated: typeof item.updated === "string" ? item.updated : undefined, minLevelForFlea: Number(item.minLevelForFlea) || undefined }];
  });
}
function fleaNamesFromPayload(payload: unknown): Record<string, string> {
  const root = isJsonRecord(payload) && isJsonRecord(payload.data) ? payload.data : payload;
  const dictionary = isJsonRecord(root) && isJsonRecord(root.translations) ? root.translations : root;
  if (!isJsonRecord(dictionary)) return {};
  return Object.fromEntries(Object.entries(dictionary).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}
type FleaMarketState = { items: FleaItem[]; loading: boolean; error: string; updatedAt: Date | null; lastManualRefreshAt: number };
function FleaMarketPage({ mode, data, onRefresh }: { mode: GameMode; data: FleaMarketState; onRefresh: () => void }) {
  const { items, loading, error, updatedAt, lastManualRefreshAt } = data;
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"lastLowPrice" | "traderHighPrice" | "avg24hPrice" | "name">("lastLowPrice");
  const [currentPage, setCurrentPage] = useState(0);
  const [now, setNow] = useState(Date.now());
  const cooldownUntil = lastManualRefreshAt + 10_000;
  useEffect(() => {
    if (!lastManualRefreshAt || now >= cooldownUntil) return;
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [lastManualRefreshAt, now, cooldownUntil]);
  useEffect(() => setCurrentPage(0), [query, sort]);
  const filtered = items.filter((item) => `${item.name} ${item.normalizedName}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : (b[sort] ?? 0) - (a[sort] ?? 0));
  const pageCount = Math.max(1, Math.ceil(filtered.length / 100));
  const page = Math.min(currentPage, pageCount - 1);
  const pageItems = filtered.slice(page * 100, (page + 1) * 100);
  return <section className="page-content polymarket-page"><header className="page-heading"><div><span className="eyebrow">ESCAPE FROM TARKOV · FLEA MARKET</span><h1>플리마켓</h1><p>{mode === "PVE" ? "PvE" : "PvP"} 인게임 플리마켓의 아이템별 루블 시세입니다. 가격은 Tarkov.dev에서 가져옵니다.</p></div><label className="polymarket-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="아이템 이름 검색" /></label></header>
    <div className="polymarket-toolbar"><div><strong>거래 가격 등록 아이템</strong><span>{filtered.length} / {items.length}</span>{updatedAt && <small>조회 {updatedAt.toLocaleTimeString()}</small>}</div><label className="flea-sort">정렬<select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="lastLowPrice">비싼 상품 순</option><option value="traderHighPrice">상점 최고가 순</option><option value="avg24hPrice">24시간 평균 순</option><option value="name">이름 순</option></select></label><button type="button" onClick={onRefresh} disabled={loading || now < cooldownUntil}>{loading ? "불러오는 중…" : "새로고침"}</button></div>
    {error && <div className="polymarket-error" role="status">{error}<a href="https://tarkov.dev/" target="_blank" rel="noreferrer">Tarkov.dev 열기 ↗</a></div>}
    {loading && !items.length ? <div className="polymarket-empty">인게임 플리마켓 가격을 불러오는 중입니다…</div> : <div className="flea-price-list">{pageItems.map((item) => <a className="flea-price-row" key={item.id} href={`https://tarkov.dev/item/${item.normalizedName}`} target="_blank" rel="noreferrer"><img src={item.iconLink ?? ""} alt="" loading="lazy" /><strong>{item.name}</strong><span>최근 최저가 <b>{item.lastLowPrice ? `${item.lastLowPrice.toLocaleString()} ₽` : "—"}</b></span><span>상점 최고가 <b>{item.traderHighPrice ? `${item.traderHighPrice.toLocaleString()} ₽` : "—"}</b></span><span>24시간 평균 <b>{item.avg24hPrice ? `${item.avg24hPrice.toLocaleString()} ₽` : "—"}</b></span><small>{item.lastOfferCount != null ? `${item.lastOfferCount}개 매물` : "가격 정보"} ↗</small></a>)}{!loading && !error && !filtered.length && <div className="polymarket-empty">검색 결과가 없습니다.</div>}</div>}
    {filtered.length > 0 && <nav className="flea-pagination" aria-label="플리마켓 페이지 이동"><button type="button" disabled={page === 0} onClick={() => setCurrentPage((current) => Math.max(0, current - 1))}>이전</button><span>{page + 1} / {pageCount} 페이지 · {page * 100 + 1}–{Math.min((page + 1) * 100, filtered.length)} / {filtered.length}</span><button type="button" disabled={page >= pageCount - 1} onClick={() => setCurrentPage((current) => Math.min(pageCount - 1, current + 1))}>다음</button></nav>}
    <footer className="page-footer"><span>가격 출처: Tarkov.dev · {mode === "PVE" ? "PvE" : "PvP"} 플리마켓</span><span>시세는 변동되며 갱신 시점에 따라 게임 내 가격과 차이가 날 수 있습니다.</span></footer>
  </section>;
}

type CatalogItem = { id: string; name: string; normalizedName: string; types: string[]; width: number; height: number; weight: number | null; basePrice: number | null; traderPrice?: number | null; priceUnavailable?: boolean; wikiLink: string; icon: string; rigGrids?: { width: number; height: number }[]; properties: Record<string, string | number | string[]> };
const isHelmetArmorPart = (item: CatalogItem) => {
  const zones = item.properties.zones;
  return item.properties.propertiesType === "ItemPropertiesArmorAttachment" && Array.isArray(zones) && zones.length > 0 && zones.every((zone) => /Collider Type (Head|Eyes|Jaw|Ears|Neck|Parietal|BackHead)/.test(zone));
};
const headsetComparisonStats = [
  ["distanceModifier", "가청 거리 배율"], ["ambientVolume", "주변 소음 조절값"], ["dryVolume", "직접음 볼륨 조절값"],
  ["distortion", "음 왜곡값"], ["compressorGain", "컴프레서 이득값"], ["compressorThreshold", "컴프레서 임계값"],
  ["compressorAttack", "컴프레서 어택값"], ["compressorRelease", "컴프레서 릴리즈값"],
] as const;
type HeadsetStatKey = (typeof headsetComparisonStats)[number][0];
const headsetStatDescriptions: Record<HeadsetStatKey, string> = {
  distanceModifier: "게임 내부에서 청취 거리 보정에 사용하는 배율입니다. 실제 거리(미터)가 아니며, 값이 1보다 크면 기준보다 멀리 들리도록 보정됩니다.",
  ambientVolume: "주변 환경음 처리에 사용하는 내부 볼륨값입니다. 소음 차단률이나 데시벨로 직접 환산할 수 없습니다.",
  dryVolume: "헤드셋의 직접음 경로에 적용되는 내부 볼륨값입니다. 실제 출력 음량의 데시벨 값은 아닙니다.",
  distortion: "헤드셋 오디오 처리에 설정된 왜곡값입니다. 게임 데이터의 내부 수치이며 청감 품질을 단독으로 점수화하지 않습니다.",
  compressorGain: "컴프레서가 압축 처리한 소리에 적용하는 내부 이득 설정값입니다.",
  compressorThreshold: "컴프레서가 소리 압축을 시작하는 기준 내부값입니다.",
  compressorAttack: "컴프레서가 기준을 넘는 소리에 반응하는 어택 설정값입니다. 게임 내부 수치입니다.",
  compressorRelease: "컴프레서가 압축을 풀기까지 적용하는 릴리즈 설정값입니다. 게임 내부 수치입니다.",
};
const headsetStatImpacts: Record<HeadsetStatKey, { higher: string; lower: string }> = {
  distanceModifier: {
    higher: "값이 커질수록 기준 청취거리 배율이 커집니다. 1.00은 기준 거리의 100%(배율 보정 없음), 1.10은 기준 거리의 110%를 뜻합니다.",
    lower: "값이 작아질수록 기준 청취거리 배율이 줄어듭니다. 1.00을 실제 몇 m라고 고정할 수는 없습니다. 소리 종류, 환경, 게임 내 조건에 따라 기준 거리가 달라집니다.",
  },
  ambientVolume: { higher: "값이 0에 가까울수록 주변 환경음이 더 크게 들리는 방향입니다.", lower: "값이 더 음수일수록 주변 환경음을 더 낮춰 배경 소리에 덜 가려질 수 있지만, 환경음도 작아집니다." },
  dryVolume: { higher: "값이 0에 가까울수록 직접음 경로의 소리가 더 크게 반영되는 방향입니다.", lower: "값이 더 음수일수록 직접음 경로의 소리가 더 낮게 반영되는 방향입니다." },
  distortion: { higher: "왜곡 처리가 더 강해져 소리가 거칠거나 원음과 다르게 들릴 수 있습니다.", lower: "왜곡 처리가 약해져 상대적으로 원음에 가까운 소리가 됩니다." },
  compressorGain: { higher: "압축 후 이득이 커져 처리된 소리의 출력 레벨이 올라가는 방향입니다.", lower: "압축 후 이득이 작아져 처리된 소리의 출력 레벨이 낮아지는 방향입니다." },
  compressorThreshold: { higher: "임계값이 높아질수록(0에 가까워질수록) 더 큰 소리부터 압축이 적용됩니다.", lower: "임계값이 낮아질수록(더 음수일수록) 더 작은 소리부터 압축이 적용됩니다." },
  compressorAttack: { higher: "어택 시간이 길어져 큰 소리에 천천히 반응하고, 소리의 시작 부분이 더 통과할 수 있습니다.", lower: "어택 시간이 짧아져 큰 소리에 더 빠르게 반응합니다." },
  compressorRelease: { higher: "릴리즈 시간이 길어져 압축이 시작된 뒤 원래 상태로 돌아오는 데 더 오래 걸립니다.", lower: "릴리즈 시간이 짧아져 압축이 더 빨리 풀립니다." },
};
function HeadsetStatImpactDetails({ stat }: { stat: HeadsetStatKey }) {
  const impact = headsetStatImpacts[stat];
  return <div className="headset-stat-impacts"><article><strong>값이 높으면</strong><p>{impact.higher}</p></article><article><strong>값이 낮으면</strong><p>{impact.lower}</p></article></div>;
}
function HeadsetComparisonPanel({ items }: { items: CatalogItem[] }) {
  const [firstId, setFirstId] = useState("");
  const [secondId, setSecondId] = useState("");
  const [activeStat, setActiveStat] = useState<HeadsetStatKey | null>(null);
  useEffect(() => {
    if (items.length < 2) return;
    setFirstId((current) => items.some((item) => item.id === current) ? current : items[0].id);
    setSecondId((current) => items.some((item) => item.id === current && item.id !== firstId) ? current : items.find((item) => item.id !== firstId)?.id ?? "");
  }, [items, firstId]);
  const first = items.find((item) => item.id === firstId);
  const second = items.find((item) => item.id === secondId);
  const format = (key: string, value: string | number | string[] | undefined) => value == null ? "—" : key === "distanceModifier" ? `${value}×` : String(value);
  return <><details className="headset-compare-panel"><summary><strong>헤드셋 성능 비교</strong><span>접기 / 펼치기</span></summary><p className="headset-compare-note">게임 데이터의 음향 설정값입니다. 실제 미터·데시벨 단위 수치와는 다를 수 있습니다.</p><div className="headset-compare-selects"><label>헤드셋 A<select value={firstId} onChange={(event) => setFirstId(event.target.value)}>{items.map((item) => <option key={item.id} value={item.id} disabled={item.id === secondId}>{item.name}</option>)}</select></label><label>헤드셋 B<select value={secondId} onChange={(event) => setSecondId(event.target.value)}>{items.map((item) => <option key={item.id} value={item.id} disabled={item.id === firstId}>{item.name}</option>)}</select></label></div>{first && second && <div className="headset-compare-table-wrap"><table><thead><tr><th>음향 속성</th><th>{first.name}</th><th>{second.name}</th></tr></thead><tbody>{headsetComparisonStats.map(([key, label]) => <tr key={key}><th scope="row"><button type="button" className="headset-stat-info" onClick={() => setActiveStat(key)}>{label}<Info size={13} /></button></th><td>{format(key, first.properties[key])}</td><td>{format(key, second.properties[key])}</td></tr>)}</tbody></table></div>}</details>{activeStat && <div className="headset-stat-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveStat(null); }}><section className="headset-stat-dialog" role="dialog" aria-modal="true" aria-labelledby="headset-stat-title"><header><div><span className="eyebrow">HEADSET AUDIO DATA</span><h2 id="headset-stat-title">{headsetComparisonStats.find(([key]) => key === activeStat)?.[1]}</h2></div><button type="button" aria-label="닫기" onClick={() => setActiveStat(null)}>×</button></header><p>{headsetStatDescriptions[activeStat]}</p><HeadsetStatImpactDetails stat={activeStat} /><small>수치는 게임 데이터에 기록된 내부 설정값입니다.</small></section></div>}</>;
}
const itemTypeLabels: Record<string, string> = { gun: "무기", ammo: "탄약", ammoBox: "탄약 상자", wearable: "방어구·의류", mods: "무기 부품", barter: "거래품", keys: "열쇠", provisions: "식량·음료", meds: "의료품", injectors: "주사기", grenade: "수류탄", pistolGrip: "권총 손잡이", rig: "전술 조끼", suppressor: "소음기", armor: "방탄 장비", armorPlate: "방탄판", helmet: "헬멧", backpack: "배낭", glasses: "안경", headphones: "헤드셋", container: "보관함", specialSlot: "특수 슬롯", poster: "장식품", preset: "프리셋" };
const itemPropertyLabels: Record<string, string> = { class: "장비 자체 방탄 등급 (방탄판 제외)", durability: "내구도", material: "재질", caliber: "탄종", damage: "피해량", armorDamage: "방탄 피해", penetrationPower: "관통력", ergonomics: "인체공학", recoilVertical: "수직 반동", recoilHorizontal: "수평 반동", fireRate: "연사력", armorClass: "장비 자체 방탄 등급 (방탄판 제외)", maxDurability: "내구도", useTime: "사용 시간", cures: "치료 효과", stackMaxSize: "최대 중첩", ammoType: "탄 종류", distanceModifier: "가청 거리 배율", ambientVolume: "주변 소음 조절값", dryVolume: "직접음 볼륨 조절값", distortion: "음 왜곡값", compressorGain: "컴프레서 이득값", compressorThreshold: "컴프레서 임계값", compressorAttack: "컴프레서 어택값", compressorRelease: "컴프레서 릴리즈값" };
const armorMaterialLabels: Record<string, string> = { None: "없음", Aramid: "아라미드", UHMWPE: "초고분자량 폴리에틸렌", Combined: "복합소재", Titan: "티타늄", Aluminium: "알루미늄", ArmoredSteel: "강철", Ceramic: "세라믹", Glass: "유리" };
const armorMaterialDestructibility: Record<string, number> = { Aramid: 0.1875, UHMWPE: 0.3375, Combined: 0.375, Titan: 0.4125, Aluminium: 0.45, ArmoredSteel: 0.525, Ceramic: 0.6, Glass: 0.6 };

const armorZoneLabels: Record<string, string> = { RibcageUp: "가슴 윗부분", RibcageLow: "가슴 아랫부분", SpineTop: "등 윗부분", SpineDown: "등 아랫부분", Pelvis: "골반", LeftSideChestDown: "왼쪽 옆구리", RightSideChestDown: "오른쪽 옆구리", NeckFront: "목 앞면", NeckBack: "목 뒷면", LeftUpperArm: "왼쪽 위팔", RightUpperArm: "오른쪽 위팔", ParietalHead: "머리 윗부분", BackHead: "뒤통수", Ears: "귀", Eyes: "눈", Jaw: "턱", HeadCommon: "머리" };
function armorZoneLabel(zone: string) {
  if (zone.startsWith("Armor Zone Plate_")) {
    const parts = zone.replace("Armor Zone Plate_", "").split("_");
    const slug = parts.join("_").toLowerCase();
    const side = slug.includes("side_left") ? "왼쪽 옆구리" : slug.includes("side_right") ? "오른쪽 옆구리" : slug.endsWith("_back") ? "등" : "가슴";
    return `방탄판 구역 · ${side}`;
  }
  const bodyZone = zone.replace("Collider Type ", "");
  return armorZoneLabels[bodyZone] ?? bodyZone.replaceAll("_", " ");
}
function ArmorZonePanel({ zones }: { zones: string[] }) {
  if (!zones.length) return null;
  return <section className="armor-zone-panel"><h3>방어 구역 (Zones)</h3><div>{zones.map((zone) => <span key={zone}>{armorZoneLabel(zone)}</span>)}</div></section>;
}
function RigStorageLayout({ grids }: { grids: { width: number; height: number }[] }) {
  if (!grids.length) return null;
  const capacity = grids.reduce((sum, grid) => sum + grid.width * grid.height, 0);
  return <section className="rig-storage-panel"><h3>리그 내부 수납칸</h3><p>{grids.length}개 구획 · 총 {capacity}칸</p><div>{grids.map((grid, index) => <span key={`${grid.width}x${grid.height}-${index}`} title={`구획 ${index + 1}: ${grid.width} × ${grid.height}`}><i style={{ width: `${Math.max(18, grid.width * 18)}px`, height: `${Math.max(18, grid.height * 18)}px` }} />{grid.width}×{grid.height}</span>)}</div></section>;
}

type ArmorGearCategory = "vest" | "helmet" | "rig" | "other";
const armorGearCategoryLabels: Record<ArmorGearCategory, string> = { vest: "방탄복", helmet: "방탄모", rig: "방탄리그", other: "기타 방탄 장비" };
function armorGearCategory(item: CatalogItem): ArmorGearCategory | null {
  if (item.types.includes("armorPlate") || isHelmetArmorPart(item) || item.properties.propertiesType === "ItemPropertiesArmorAttachment") return null;
  if (item.types.includes("armor") && item.types.includes("rig")) return "rig";
  if (item.types.includes("helmet")) return "helmet";
  if (item.types.includes("armor")) return "vest";
  if (Number(item.properties.class) > 0) return "other";
  return null;
}

const armorCoverageOptions: { id: string; label: string; zones: string[] }[] = [
  { id: "head", label: "머리", zones: ["HeadCommon", "ParietalHead", "BackHead", "Ears", "Eyes", "Jaw"] },
  { id: "neck-front", label: "목 앞", zones: ["NeckFront"] },
  { id: "neck-back", label: "목 뒤", zones: ["NeckBack"] },
  { id: "chest-upper", label: "가슴 위", zones: ["RibcageUp"] },
  { id: "chest-lower", label: "가슴 아래", zones: ["RibcageLow"] },
  { id: "back-upper", label: "등 위", zones: ["SpineTop"] },
  { id: "back-lower", label: "등 아래", zones: ["SpineDown"] },
  { id: "side-left", label: "왼쪽 옆구리", zones: ["LeftSideChestDown"] },
  { id: "side-right", label: "오른쪽 옆구리", zones: ["RightSideChestDown"] },
  { id: "pelvis", label: "골반 앞", zones: ["Pelvis"] },
  { id: "pelvis-back", label: "골반 뒤", zones: ["PelvisBack"] },
  { id: "arm-left", label: "왼팔 위", zones: ["LeftUpperArm"] },
  { id: "arm-right", label: "오른팔 위", zones: ["RightUpperArm"] },
];
function armorItemProtects(item: CatalogItem, option: (typeof armorCoverageOptions)[number]) {
  const zones = item.properties.zones;
  return Array.isArray(zones) && option.zones.some((zone) => zones.includes(`Collider Type ${zone}`));
}

function ItemsPage({ filterType, marketItems = [] }: { filterType?: string; marketItems?: FleaItem[] } = {}) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [query, setQuery] = useState("");
  const [type, setType] = useState(filterType === "armor" || filterType === "armorPlate" ? "all" : filterType ?? "all");
  const [armorCategory, setArmorCategory] = useState<"all" | ArmorGearCategory>("all");
  const [armorCoverage, setArmorCoverage] = useState<string[]>([]);
  const [armorPartCategory, setArmorPartCategory] = useState<"all" | "plate" | "helmetPart">("all");
  const [armorFormulaOpen, setArmorFormulaOpen] = useState(false);
  const [sort, setSort] = useState<"name" | "price" | "armorClass">("name");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [limit, setLimit] = useState(120);
  const marketById = useMemo(() => new globalThis.Map(marketItems.map((item) => [item.id, item])), [marketItems]);
  useEffect(() => { fetch("/items.json").then((response) => response.json()).then(setItems).catch(() => setItems([])); }, []);
  useEffect(() => setLimit(120), [query, type, sort, armorCategory, armorCoverage, armorPartCategory]);
  const catalogItems = useMemo(() => items.filter((item) => !item.types.includes("injectors") && (filterType === "armor" ? armorGearCategory(item) !== null : filterType === "armorPlate" ? item.types.includes("armorPlate") || isHelmetArmorPart(item) : !filterType || item.types.includes(filterType))), [items, filterType]);
  const types = useMemo(() => [...new Set(catalogItems.flatMap((item) => item.types))].sort(), [catalogItems]);
  const filtered = useMemo(() => catalogItems.filter((item) => (filterType !== "armor" || (armorCategory === "all" || armorGearCategory(item) === armorCategory) && armorCoverage.every((id) => { const option = armorCoverageOptions.find((entry) => entry.id === id); return !option || armorItemProtects(item, option); })) && (filterType !== "armorPlate" || armorPartCategory === "all" || (armorPartCategory === "helmetPart" ? isHelmetArmorPart(item) : !isHelmetArmorPart(item))) && (type === "all" || item.types.includes(type)) && `${item.name} ${item.normalizedName}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "armorClass" ? (Number(b.properties.class) || 0) - (Number(a.properties.class) || 0) || a.name.localeCompare(b.name) : (a.basePrice ?? Number.POSITIVE_INFINITY) - (b.basePrice ?? Number.POSITIVE_INFINITY) || a.name.localeCompare(b.name)), [catalogItems, query, sort, type, filterType, armorCategory, armorCoverage, armorPartCategory]);
  const selected = useMemo(() => filtered.find((item) => item.id === selectedId) ?? filtered[0], [filtered, selectedId]);
  const currentFleaPrice = Number(selected ? marketById.get(selected.id)?.lastLowPrice : 0) || 0;
  const currentTraderPrice = Number(selected?.traderPrice) || 0;
  const selectedAvailablePrices = [currentFleaPrice, currentTraderPrice].filter((price) => price > 0);
  const selectedReferencePrice = selectedAvailablePrices.length ? Math.min(...selectedAvailablePrices) : selected?.basePrice ?? null;
  const categoryName = (value: string) => itemTypeLabels[value] ?? value.replace(/([A-Z])/g, " $1").replace(/^./, (letter) => letter.toUpperCase());
  const openWiki = (event: React.MouseEvent<HTMLAnchorElement>, url: string) => { if (isTauri()) { event.preventDefault(); void openUrl(url).catch((reason) => console.error("Failed to open item wiki page", reason)); } };
  return <section className="page-content item-catalog-page"><header className="page-heading"><div><span className="eyebrow">FIELD GUIDE · ITEMS</span><h1>{filterType === "headphones" ? "헤드셋" : filterType === "armorPlate" ? "방탄판" : filterType === "armor" ? "방탄 장비" : "아이템 도감"}</h1><p>{filterType === "headphones" ? "가청 거리 배율과 음향 처리 설정 등 게임 내부 헤드셋 데이터를 비교합니다." : "아이템을 검색하고 기본 정보를 확인합니다."}</p></div><span className="item-catalog-total">{filtered.length.toLocaleString()}종</span></header>
    <div className="item-catalog-toolbar"><label className="item-search"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="아이템 이름 검색" /></label>{filterType === "armor" ? <label>방탄 장비 분류<select value={armorCategory} onChange={(event) => setArmorCategory(event.target.value as typeof armorCategory)}><option value="all">전체 장비</option>{Object.entries(armorGearCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label> : filterType === "armorPlate" ? <label>방탄판 종류<select value={armorPartCategory} onChange={(event) => setArmorPartCategory(event.target.value as typeof armorPartCategory)}><option value="all">전체</option><option value="plate">방탄판</option><option value="helmetPart">방탄모 파츠</option></select></label> : <label>종류<select value={type} onChange={(event) => setType(event.target.value)}><option value="all">전체 종류</option>{types.map((value) => <option key={value} value={value}>{categoryName(value)}</option>)}</select></label>}<label>정렬<select value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="price">가격순</option><option value="name">이름순</option>{filterType === "armorPlate" && <option value="armorClass">방탄 등급순</option>}</select></label></div>
    {filterType === "headphones" && <HeadsetComparisonPanel items={catalogItems} />}
    {filterType === "armor" && <section className="armor-coverage-filter" aria-label="방어 부위 선택"><div className="armor-coverage-heading"><div><strong>방어 부위</strong><small>선택한 부위를 모두 방어하는 장비만 표시합니다.</small></div>{armorCoverage.length > 0 && <button type="button" onClick={() => setArmorCoverage([])}>선택 초기화</button>}</div><div className="armor-coverage-options">{armorCoverageOptions.map((option) => <button type="button" key={option.id} className={armorCoverage.includes(option.id) ? "selected" : ""} aria-pressed={armorCoverage.includes(option.id)} onClick={() => setArmorCoverage((current) => current.includes(option.id) ? current.filter((id) => id !== option.id) : [...current, option.id])}>{option.label}</button>)}</div></section>}
    {!items.length ? <div className="item-catalog-empty">아이템 데이터를 불러오는 중입니다.</div> : <div className="item-catalog-layout"><div className="item-catalog-results"><div className="item-catalog-grid">{filtered.slice(0, limit).map((item) => <button type="button" key={item.id} className={`item-catalog-card ${selected?.id === item.id ? "selected" : ""}`} onClick={() => setSelectedId(item.id)}><img src={item.icon} alt="" loading="lazy" /><span><strong>{item.name}</strong><small>{filterType === "armor" ? armorGearCategoryLabels[armorGearCategory(item) ?? "other"] : filterType === "armorPlate" ? (isHelmetArmorPart(item) ? "방탄모 파츠" : "방탄판") : item.types.slice(0, 2).map(categoryName).join(" · ") || "기타"}</small></span></button>)}</div>{filtered.length > limit && <button type="button" className="item-load-more" onClick={() => setLimit((current) => current + 120)}>더 보기 · {Math.min(120, filtered.length - limit)}개</button>}{!filtered.length && <p className="item-catalog-empty">검색 결과가 없습니다.</p>}</div>
      {selected && <aside className="item-catalog-detail"><div className="item-detail-image"><img src={selected.icon} alt="" /></div><span className="eyebrow">ITEM DETAILS</span><h2>{selected.name}</h2><div className="item-type-tags">{selected.types.map((value) => <span key={value}>{categoryName(value)}</span>)}</div><dl><div><dt>무게</dt><dd>{selected.weight == null ? "—" : `${selected.weight} kg`}</dd></div><div><dt>크기</dt><dd>{selected.width} × {selected.height}</dd></div><div><dt>기준 가격</dt><dd>{selected.priceUnavailable && selectedAvailablePrices.length === 0 ? "\uAC00\uACA9 \uCC45\uC815\uBD88\uAC00" : selectedReferencePrice == null ? "—" : `${selectedReferencePrice.toLocaleString()} ₽`}</dd></div>{filterType === "armorPlate" && (() => { const material = String(selected.properties.material ?? ""); const durability = Number(selected.properties.durability); const destructibility = armorMaterialDestructibility[material]; const effectiveDurability = Number.isFinite(durability) && destructibility ? durability / destructibility : null; return <><div><dt>방어 등급</dt><dd>{selected.properties.class == null ? "—" : `클래스 ${selected.properties.class}`}</dd></div><div><dt>내구도</dt><dd>{Number.isFinite(durability) ? durability.toLocaleString() : "—"}</dd></div><div><dt>재질</dt><dd>{(armorMaterialLabels[material] ?? material) || "—"}</dd></div><div><dt>실질 내구도</dt><dd>{effectiveDurability == null ? "—" : effectiveDurability.toLocaleString(undefined, { maximumFractionDigits: 1 })}</dd></div></>; })()}{Object.entries(selected.properties).filter(([key]) => key !== "propertiesType" && (filterType !== "armorPlate" || !["class", "durability", "material"].includes(key)) && !(filterType === "armor" && key === "zones")).map(([key, value]) => <div key={key}><dt>{itemPropertyLabels[key] ?? categoryName(key)}</dt><dd>{key === "distanceModifier" ? String(value) + "×" : key === "material" ? (armorMaterialLabels[String(value)] ?? value) : Array.isArray(value) ? value.map((entry) => armorMaterialLabels[String(entry)] ?? entry).join(", ") : typeof value === "number" ? value.toLocaleString() : value}</dd></div>)}</dl>{filterType === "armor" && Array.isArray(selected.properties.zones) && <ArmorZonePanel zones={selected.properties.zones} />}{filterType === "armor" && <RigStorageLayout grids={selected.rigGrids ?? []} />}{filterType === "armorPlate" && <><small>실질 내구도 = 내구도 ÷ 재질 파괴 계수</small><button type="button" className="armor-formula-open" onClick={() => setArmorFormulaOpen(true)}><Info size={14} /> 공식 및 재질 계수</button></>}{selected.wikiLink && <a className="item-wiki-link" href={selected.wikiLink} target="_blank" rel="noreferrer" onClick={(event) => openWiki(event, selected.wikiLink)}>영문 위키에서 보기 ↗</a>}</aside>}</div>}
    {armorFormulaOpen && <div className="armor-formula-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setArmorFormulaOpen(false); }}><section className="armor-formula-modal" role="dialog" aria-modal="true" aria-labelledby="armor-formula-title"><header><div><span className="eyebrow">ARMOR PLATE CALCULATION</span><h2 id="armor-formula-title">실질 내구도 계산식</h2></div><button type="button" className="armor-formula-close" aria-label="닫기" onClick={() => setArmorFormulaOpen(false)}><X size={18} /></button></header><p className="armor-formula-equation">실질 내구도 = 기본 내구도 ÷ 재질 파괴 계수</p><p>파괴 계수가 낮을수록 같은 기본 내구도에서 실질 내구도가 높습니다. 아래 계수는 현재 방탄판 데이터 계산에 적용되는 값입니다.</p><div className="armor-formula-table-wrap"><table><thead><tr><th>재질</th><th>파괴 계수</th></tr></thead><tbody>{Object.entries(armorMaterialDestructibility).map(([material, factor]) => <tr key={material}><td>{armorMaterialLabels[material] ?? material}</td><td>{factor.toFixed(4)}</td></tr>)}</tbody></table></div></section></div>}
    <footer className="page-footer"><span>아이템 데이터: Tarkov.dev 오프라인 카탈로그</span><span>{catalogItems.length.toLocaleString()}종 등록</span></footer></section>;
}

function ComingSoon({ tab }: { tab: Tab }) {
  if (tab === "시즌 패스") return <SeasonPassPage />;
  if (tab === String.fromCharCode(0xCEEC, 0xD2F0, 0xC2A4, 0xD2B8, 0x20, 0xC11C, 0xD074)) return <CultistCirclePage />;
  return <div className="page-content coming-page"><div className="eyebrow"><span className="live-dot" /> FIELDNOTE MODULE</div><h1>{tab} <em>준비 중</em></h1><p>이 모듈은 다음 업데이트에서 사용할 수 있습니다.</p><div className="coming-card"><div className="coming-icon"><Backpack size={25} /></div><div><span className="eyebrow">MODULE STATUS</span><strong>{tab} 데이터베이스 동기화 대기 중</strong></div><span className="tag">COMING SOON</span></div></div>;
}

export default App;

