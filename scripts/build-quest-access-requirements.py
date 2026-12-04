import json
import urllib.parse
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TRADERS = {
    "54cb50c76803fa8b248b4571": "Prapor",
    "54cb57776803fa99248b456e": "Therapist",
    "579dc571d53a0658a154fbec": "Fence",
    "58330581ace78e27b8b10cee": "Skier",
    "5935c25fb3acc3127c3d8cd9": "Peacekeeper",
    "5a7c2eca46aef81a7ca2145d": "Mechanic",
    "5ac3b934156ae10c4430e83c": "Ragman",
    "5c0647fdd443bc2504c2d371": "Jaeger",
    "6617beeaa9cfa777ca915b7c": "Ref",
}
# Tarkov.dev exposes the 1.1.0 trader batch counters as opaque global variable IDs.
# Their LL tiers and base batches are mapped here; each counter value is the
# number of quests that must be completed from the base and earlier batches.
GROUP_VARIABLE_LEVELS = {
    "6a20540cf1b67a977cc5a088": 1, "6a2688488bba18e0b0187a04": 2,
    "6a32651a811905ed0cac0973": 3, "6a326525789ae12ecb0b2807": 4,
    "6a4e4ab3ecd1145894d00990": 1, "6a4e4aed3ded7a18126603f6": 2,
    "6a4e4b28629dc64c4001967c": 3, "6a56925b1c30ba5a77c7c518": 4,
    "6a59f3ba06c8949abad30871": 1, "6a5a111de1f417ac80a163e5": 2,
    "6a5a115181116e807b55f258": 3, "6a5a1192efde11cc7105b18f": 4,
    "6a3171c927ca9591bf4db1c4": 1, "6a3c0fefbea2d2ad581c090b": 2,
    "6a3cf95c6b35530c4a4f532e": 3, "6a3d1c0990e9ffe15463e961": 4,
    "6a5ba40fe5c4eaef5610f232": 1, "6a5ba450a7851e16ce0bde44": 2,
    "6a5ba48b8cfd0bddb3d4d2e1": 3, "6a5ba4c57cbb93b629051591": 4,
    "6a4b339f18db62e03b4f7ded": 1, "6a4b4e6a30dac4b01af220aa": 2,
    "6a4b9c9a60b56d421cceea18": 3,
    "6a43a01ccc83aceedd35f09c": 1, "6a43a095bfef0cd74c298963": 2,
    "6a43a13633c97d216dfc85de": 3, "6a43a16dde81644a7951f31b": 4,
}
BASE_GROUP_TASKS = {
    "54cb50c76803fa8b248b4571": {
        1: ("debut", "oil-change", "search-mission", "shooting-cans"),
        2: ("capturing-outposts", "district-patrol", "green-corridor-bear", "possessor", "the-punisher-part-1", "youve-got-mail", "glory-to-cpsu", "grenadier", "ice-cream-cones", "the-good-times-part-1"),
        3: ("easy-job", "no-place-for-renegades", "the-bunker"),
        4: ("getting-some-air", "regulated-materials", "the-art-of-explosion"),
    },
    "54cb57776803fa99248b456e": {
        1: ("health-care-privacy-part-1", "operation-aquarius", "supply-plans", "war-never-changes", "first-in-line"),
        2: ("aid-stations", "all-is-revealed", "population-census"),
        3: ("charity", "colleagues", "lost-contact"),
        4: ("beneath-the-streets", "decontamination-service"),
    },
    "58330581ace78e27b8b10cee": {
        1: ("supplier", "burning-rubber", "consolation-prize"),
        2: ("beyond-the-red-meat", "chumming", "exit-here", "easy-money-part-1-pvp-zone", "easy-money-part-1-pve-zone"),
        3: ("classified-technologies", "irresistible", "missing-cargo"),
        4: ("bullshit", "silent-caliber", "profitable-venture", "safety-guarantee"),
    },
    "5a7c2eca46aef81a7ca2145d": {
        1: ("gunsmith-mp-133", "introduction", "passion-for-ergonomics", "saving-the-mole"),
        2: ("a-helping-hand", "black-swan", "broadcast-part-1", "rat-hunting", "watching-you"),
        3: ("back-door", "gunsmith-akm-bear", "gunsmith-m4a1-usec", "surplus-goods"),
        4: ("calibration", "gunsmith-master-part-1", "psycho-sniper", "setting-priorities", "hobby-club"),
    },
    "5935c25fb3acc3127c3d8cd9": {
        1: ("chemical-experiments", "fuel-shortage", "seizing-the-initiative"),
        2: ("fishing-gear", "one-way-ticket", "the-cult", "wet-job-part-1"),
        3: ("demonstration-model", "revision-lighthouse", "revision-reserve", "tracker"),
        4: ("samples", "worst-job-in-the-world"),
    },
    "5ac3b934156ae10c4430e83c": {
        1: ("fresh-stock", "fuel-crisis", "make-ultra-great-again", "pathfinder", "only-business"),
        2: ("audit", "break-the-deal", "dandies", "nothing-fishy-about-this"),
        3: ("a-fuel-matter", "audiophile", "booze", "drip-out-part-1-bear", "drip-out-part-1-usec", "know-your-place"),
    },
    "5c0647fdd443bc2504c2d371": {
        1: ("a-wedge-between-us", "acquaintance", "all-this-filth", "rough-tarkov"),
        2: ("the-huntsman-path-big-game", "the-huntsman-path-crooked-cop", "the-huntsman-path-factory-chief", "the-huntsman-path-sellout", "cease-fire", "dragnet", "every-hunter-knows-this", "the-survivalist-path-thrifty", "thirsty-hounds"),
        3: ("fishing-place", "reserve", "the-huntsman-path-administrator-bear", "the-huntsman-path-administrator-usec"),
        4: ("slaughterhouse", "stray-dogs", "the-huntsman-path-control"),
    },
}

modes = {}
mode_pages = {}
task_count = {}
known_task_names = set()
for mode in ("pve", "pvp"):
    tasks = json.loads((ROOT / f"resources/quests/tasks.{mode}.json").read_text(encoding="utf-8"))["data"]["tasks"]
    known_task_names.update(task.get("normalizedName") for task in tasks.values())
    records = {}
    pages = set()
    task_by_id = tasks
    for task in tasks.values():
        page = urllib.parse.unquote(urllib.parse.urlparse(task.get("wikiLink", "")).path).split("/")[-1].lower()
        pages.add(page)
        requirements = [
            {
                "trader": TRADERS[item["trader"]],
                "type": item.get("requirementType"),
                "compare": item.get("compareMethod", ">="),
                "value": item.get("value", 0),
            }
            for item in task.get("traderRequirements", [])
            if item.get("trader") in TRADERS
        ]
        task_requirements = []
        for item in task.get("taskRequirements", []):
            parent = task_by_id.get(item.get("task"), {})
            parent_page = urllib.parse.unquote(urllib.parse.urlparse(parent.get("wikiLink", "")).path).split("/")[-1].lower()
            task_requirements.append({
                "page": parent_page,
                "title": parent.get("normalizedName") or parent.get("name") or parent_page,
                "statuses": item.get("status", []),
            })
        player_level = task.get("minPlayerLevel", 0)
        records.setdefault(page, []).append({"playerLevel": player_level if player_level > 1 else 0, "traderRequirements": requirements, "taskRequirements": task_requirements})
    for page, variants in records.items():
        records[page] = list({json.dumps(variant, sort_keys=True): variant for variant in variants}.values())

    def task_page(task):
        return urllib.parse.unquote(urllib.parse.urlparse(task.get("wikiLink", "")).path).split("/")[-1].lower()

    def task_group(task, visited=None):
        visited = visited or set()
        task_id = task.get("id")
        if task_id in visited:
            return 1
        visited = visited | {task_id}
        trader_id = task.get("trader")
        direct_levels = [item.get("value", 1) for item in task.get("traderRequirements", []) if item.get("trader") == trader_id and item.get("requirementType") == "level"]
        if direct_levels:
            return max(direct_levels)
        grouped_levels = [GROUP_VARIABLE_LEVELS[item.get("variableId")] for item in task.get("otherRequirements", []) if item.get("type") == "globalVariable" and item.get("variableId") in GROUP_VARIABLE_LEVELS]
        if grouped_levels:
            return max(grouped_levels)
        parents = [task_by_id.get(item.get("task")) for item in task.get("taskRequirements", [])]
        parents = [parent for parent in parents if parent]
        return max((task_group(parent, visited) for parent in parents), default=1)

    for task in tasks.values():
        trader_id = task.get("trader")
        trader_name = TRADERS.get(trader_id)
        page = task_page(task)
        group_requirements = [item for item in task.get("otherRequirements", []) if item.get("type") == "globalVariable" and item.get("variableId") in GROUP_VARIABLE_LEVELS]
        for group_requirement in group_requirements:
            variable_id = group_requirement["variableId"]
            loyalty_level = GROUP_VARIABLE_LEVELS[variable_id]
            required_count = int(group_requirement.get("value", 0))
            qualifying = []
            for candidate in tasks.values():
                if candidate.get("trader") != trader_id:
                    continue
                candidate_group_requirements = [item for item in candidate.get("otherRequirements", []) if item.get("type") == "globalVariable" and item.get("variableId") in GROUP_VARIABLE_LEVELS]
                is_base_task = candidate.get("normalizedName") in BASE_GROUP_TASKS.get(trader_id, {}).get(loyalty_level, ())
                if not is_base_task and task_group(candidate) != loyalty_level:
                    continue
                is_previous_group = any(item.get("variableId") == variable_id and int(item.get("value", 0)) < required_count for item in candidate_group_requirements)
                if not (is_base_task or is_previous_group):
                    continue
                candidate_page = task_page(candidate)
                if candidate_page and candidate_page not in qualifying:
                    qualifying.append(candidate_page)
            if len(qualifying) < required_count:
                raise ValueError(f"Not enough LL{loyalty_level} group candidates for {page} in {mode}: need {required_count}, found {len(qualifying)}")
            if page not in records:
                continue
            for variant in records[page]:
                variant["enforceRequirements"] = True
                if trader_name and not any(item.get("trader") == trader_name and item.get("type") == "level" and item.get("value", 0) >= loyalty_level for item in variant["traderRequirements"]):
                    variant["traderRequirements"].append({"trader": trader_name, "type": "level", "compare": ">=", "value": loyalty_level})
                count_requirement = {"trader": trader_name, "level": loyalty_level, "count": required_count, "tasks": [{"page": item, "title": item, "statuses": ["complete"]} for item in qualifying]}
                variant.setdefault("taskCountRequirements", [])
                if count_requirement not in variant["taskCountRequirements"]:
                    variant["taskCountRequirements"].append(count_requirement)

    # The English wiki lists both loyalty thresholds for Setting Priorities;
    # the mode API currently provides Mechanic LL4 only.
    if "setting_priorities" in records:
        records["setting_priorities"][0]["traderRequirements"] = [
            {"trader": "Mechanic", "type": "level", "compare": ">=", "value": 3},
            {"trader": "Peacekeeper", "type": "level", "compare": ">=", "value": 4},
        ]
    modes[mode] = records
    mode_pages[mode] = pages
    task_count[mode] = sum(bool(task.get("taskRequirements")) for task in tasks.values())

missing_base_tasks = sorted({name for levels in BASE_GROUP_TASKS.values() for names in levels.values() for name in names if name not in known_task_names})
if missing_base_tasks:
    raise ValueError(f"Unknown LL base quests: {', '.join(missing_base_tasks)}")

payload = {
    "source": "Tarkov.dev mode-specific task data",
    "sourceUrls": ["https://json.tarkov.dev/pve/tasks", "https://json.tarkov.dev/regular/tasks"],
    "fetchedAt": date.today().isoformat(),
    "modes": modes,
}
(ROOT / "resources/quests/quest-access-requirements.json").write_text(
    json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
print(f"Saved quest access requirements: PvE={len(modes['pve'])}, PvP={len(modes['pvp'])}")
print(f"Saved task prerequisite source rows: PvE={task_count['pve']}, PvP={task_count['pvp']}")

availability = {
    "source": "Tarkov.dev mode-specific task datasets",
    "sourceUrls": ["https://json.tarkov.dev/pve/tasks", "https://json.tarkov.dev/regular/tasks"],
    "fetchedAt": date.today().isoformat(),
    "pveOnly": sorted(mode_pages["pve"] - mode_pages["pvp"]),
    "pvpOnly": sorted(mode_pages["pvp"] - mode_pages["pve"]),
}
(ROOT / "resources/quests/quest-mode-availability.json").write_text(
    json.dumps(availability, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
)
print(f"Saved mode availability: PvE-only={len(availability['pveOnly'])}, PvP-only={len(availability['pvpOnly'])}")
