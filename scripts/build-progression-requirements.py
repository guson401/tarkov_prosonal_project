import json
import urllib.parse
from datetime import date
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
QUESTS_PATH = ROOT / "resources/quests/quests.en.json"
OUTPUT_PATH = ROOT / "resources/quests/quest-required-items.json"
INCLUDED_OBJECTIVES = {"giveItem", "findItem", "plantItem"}


def page_name(url):
    return urllib.parse.unquote(urllib.parse.urlparse(url).path).rstrip("/").split("/")[-1].lower()


quest_payload = json.loads(QUESTS_PATH.read_text(encoding="utf-8"))
quest_details = {page_name(quest.get("url", "")): {"title": quest["title"], "id": quest["id"]} for quest in quest_payload["quests"]}
modes = {}

for mode in ("pve", "pvp"):
    tasks = json.loads((ROOT / f"resources/quests/tasks.{mode}.json").read_text(encoding="utf-8"))["data"]["tasks"]
    requirements = []
    for task in tasks.values():
        page = page_name(task.get("wikiLink", ""))
        groups = []
        for objective in task.get("objectives", []):
            objective_type = objective.get("type")
            if objective_type not in INCLUDED_OBJECTIVES:
                continue
            item_ids = list(dict.fromkeys(objective.get("items", [])))
            if not item_ids:
                continue
            group = {
                "type": objective_type,
                "count": max(1, int(objective.get("count", 1))),
                "optional": bool(objective.get("optional", False)),
                "foundInRaid": bool(objective.get("foundInRaid", False)),
                "items": item_ids,
            }
            if page == "first_in_line" and objective_type == "giveItem":
                group["label"] = "의료 아이템"
            groups.append(group)
        if groups:
            requirements.append({
                "page": page,
                "title": quest_details.get(page, {}).get("title", task.get("normalizedName") or task.get("name") or page),
                "questId": quest_details.get(page, {}).get("id"),
                "groups": groups,
            })
    modes[mode] = sorted(requirements, key=lambda quest: quest["title"].casefold())

payload = {
    "source": "Tarkov.dev mode-specific task data",
    "sourceUrls": ["https://json.tarkov.dev/pve/tasks", "https://json.tarkov.dev/regular/tasks"],
    "fetchedAt": date.today().isoformat(),
    "modes": modes,
}
OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Saved item requirements: PvE={len(modes['pve'])}, PvP={len(modes['pvp'])}")
