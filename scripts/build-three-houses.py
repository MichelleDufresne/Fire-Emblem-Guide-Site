"""Build the offline Three Houses guide from the two public data indexes."""
import concurrent.futures
import hashlib
import html
import json
import pathlib
import re
import subprocess
import tempfile

CACHE = pathlib.Path(tempfile.gettempdir()) / "fe3h-journal-input"
OUT = pathlib.Path(__file__).resolve().parents[1] / "dist" / "three-houses"
ARCHIVE = "https://houses.fedatamine.com"
GUIDE = "https://www.fe3h.com"
CACHE.mkdir(exist_ok=True)
OUT.mkdir(exist_ok=True)
links = re.compile(r'<a\b[^>]*href="([^"]+)"[^>]*>(.*?)</a>', re.S)
image = re.compile(r'<img[^>]*src="([^"]+)"')


def fetch(url, path):
    if not path.exists():
        temp = path.with_suffix(".partial")
        subprocess.run(["curl.exe", "-fsSL", "--retry", "2", "--max-time", "40", url, "-o", str(temp)], check=True)
        temp.replace(path)
    return path


def page(url, key):
    return fetch(url, CACHE / (key + ".html")).read_text(encoding="utf8")


def clean(text):
    text = re.sub(r'\{\{"([^"]+)"\[[^\]]*\]\}\}', r'\1', text)
    return html.unescape(re.sub(r"<[^>]*>", "", text)).strip()


def guide(key, path=None):
    source = page(GUIDE + "/" + (path or key), "fe-" + key)
    script = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', source, re.S)
    return json.loads(script[1])["props"]["pageProps"]


def directory(key, lang="zh-cn"):
    return links.findall(page(f"{ARCHIVE}/{lang}/{key}/", ("" if lang == "zh-cn" else lang+"-") + key))


def pick(row, fields):
    return {f: row[f] for f in fields.split() if f in row and row[f] not in (None, [], {}, "")}


def png(job):
    url, output = job
    output.parent.mkdir(exist_ok=True)
    fetch(url, output)
    if not output.read_bytes().startswith(b"\x89PNG"):
        raise ValueError(str(output))


def build_class_and_skill_art(db):
    # FE16 map sprites are hosted under MediaWiki's hashed original-file paths.
    variants = {
        "armored_lord":"edelgard", "emperor":"edelgard", "barbarossa":"claude",
        "wyvern_master":"claude", "great_lord":"dimitri", "high_lord":"dimitri",
        "lord":"edelgard", "enlightened_one":"byleth_m", "death_knight":"jeritza",
    }
    def sprite(job):
        key = job["id"]
        dest = OUT / "classes" / (key + ".png")
        if dest.exists():
            return
        from PIL import Image
        variant = "_" + variants[key] if key in variants else ""
        name = f"Ma_fe16_{key}{variant}_playable.gif"
        digest = hashlib.md5(name.encode()).hexdigest()
        source = fetch(f"https://cdn.fireemblemwiki.org/{digest[0]}/{digest[:2]}/{name}", CACHE / name)
        with Image.open(source) as frames:
            frames.convert("RGBA").save(dest)

    def skill(key):
        dest = fetch(f"{GUIDE}/assets/images%2Fskills%2F{key}.webp", OUT / "skills" / (key + ".webp"))
        if dest.read_bytes()[8:12] != b"WEBP":
            raise ValueError(str(dest))

    (OUT / "classes").mkdir(exist_ok=True)
    (OUT / "skills").mkdir(exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
        list(pool.map(sprite, db["classes"]))
        list(pool.map(skill, sorted({k for c in db["characters"] for k in c.get("skills", {})})))


def glossary_records(key, url_path, fields):
    groups = next(iter(guide(key, url_path).values()))
    urls = re.findall(r'href="(/[^"?#]+)"', (CACHE / ("fe-"+key+".html")).read_text(encoding="utf8"))
    detail_paths = {url.rsplit("/", 1)[-1]:url for url in urls if url.startswith("/"+url_path+"/")}
    if isinstance(groups, list):
        groups = {"": groups}
    records = []
    for sub, rows in groups.items():
        for row in rows:
            rid = row["id"]
            fallback = "/"+url_path+"/"+(sub+"/" if key in ("classes","weapons","items") and sub else "")+rid
            records.append(dict(id=rid, name=row["name"], group=sub, facts=pick(row, fields),url=GUIDE+detail_paths.get(rid,fallback)))
    return records


def activities():
    records = []
    tables = {"greenhouse":{0:"Cultivation",1:"Stat booster seeds"},
              "lectures":{0:"Instruction points",1:"Instruction experience",8:"Group tasks",9:"Lecture experience"},
              "dining_hall":{5:"Dining events",6:"Cooking bonuses"}}
    for slug, selected in tables.items():
        url = GUIDE+"/monastery/"+slug
        source = page(url,"activity-"+slug)
        data = re.findall(r"<table[^>]*>(.*?)</table>",source,re.S)
        for ix, label in selected.items():
            rows = re.findall(r"<tr[^>]*>(.*?)</tr>",data[ix],re.S)
            headings = [clean(x) for x in re.findall(r"<th\b[^>]*>(.*?)</th>",rows[0],re.S)]
            values = {}
            for row in rows[1:]:
                cells = [clean(x.replace("</a>", "</a> ")) for x in re.findall(r"<td[^>]*>(.*?)</td>",row,re.S)]
                if len(cells)==len(headings): values[cells[0]]=dict(zip(headings[1:],cells[1:]))
            records.append(dict(id=slug+"-"+str(ix),name=label,url=url,facts=values))
    return records


def build():
    db = {}
    groups = guide("characters")
    characters = [groups["bylethData"]]
    for key in ("blackEaglesData", "blueLionsData", "goldenDeerData", "churchMembersData", "ashenWolvesData"):
        characters.extend(groups[key])
    roster = {}
    for lang in ("en-us", "zh-cn"):
        for path, body in directory("characters", lang):
            if re.fullmatch(r"/(?:en-us|zh-cn)/characters/\d+", path) and image.search(body):
                roster.setdefault(path.split("/")[-1], {}).update({lang:clean(body),"img":image.search(body)[1]})
    jobs = []
    db["characters"] = []
    side_roster = set("byleth edelgard dimitri claude ashe linhardt hilda yuri hapi constance balthus".split())
    for row in characters:
        data = pick(row, "id affiliation gender age birthday startingClass baseStats growthRates skills crests recruitment autoRecruitmentCondition variableRecruitment gifts dislikedGifts lostItems learnedMagic personalAbility supports learnedAbilities learnedCombatArts teatime buddingTalentSkill")
        data["name"] = row["name"]["first"]
        if data["id"] in side_roster:
            side_url="https://fireemblemarchives.com/character/fe16-"+data["id"]+"/"
            side=page(side_url,"side-"+data["id"]).split("Cindered Shadows starting stats</summary>",1)[1]
            start=re.search(r"Side story Chapter (\d+) · Level (\d+) ([\w ]+) · Move",side)
            classes=re.search(r'Alternate classes</th><td>(.*?)</td>',side)[1]
            base=re.search(r'Starting stats</th>(.*?)</tr>',side,re.S)[1]
            data["sideStory"]=dict(chapter=int(start[1]),level=int(start[2]),job=start[3].lower().replace(" ","_"),
                alternatives=[c.strip().lower().replace(" ","_") for c in clean(classes).split(",")],
                stats=dict(zip("hp str mag dex spd lck def res cha".split(),[clean(x) for x in re.findall(r"<td[^>]*>(.*?)</td>",base,re.S)])),url=side_url)
        found = next((v for v in roster.values() if v.get("en-us","").lower()==data["name"].lower()), None)
        if found:
            data["zh"] = found.get("zh-cn","")
            data["portrait"] = "portraits/"+data["id"]+".png"
            jobs.append((found["img"], OUT/data["portrait"]))
        db["characters"].append(data)
    db["classes"] = glossary_records("classes","classes","certification gender restriction abilities proficiencies masteryAbilities masteryCombatArts growths baseStats promotionBonuses")
    chapter_links = {}
    for path, body in directory("chapters","en-us"):
        match = re.match(r"/en-us/chapters/([\w-]+)/(\d+)/",path)
        if match:
            chapter_links[match[1].replace("-","_")+":"+match[2]] = {"name":clean(body),"url":ARCHIVE+path}
    db["chapterLinks"] = chapter_links
    db["chapters"] = {}
    for route, rows in guide("maps","chapters")["chaptersData"].items():
        db["chapters"][route] = [dict(pick(r,"id index title mission winCondition defeatCondition units obtainableItems"),
                                    url=f"{GUIDE}/chapters/{route}/{r['id']}") for r in rows]
    db["paralogues"] = [dict(pick(r,"id title availability winCondition defeatCondition relevantUnits rewards unitsData part"),url=GUIDE+"/paralogues/"+r["id"]) for r in guide("paralogues")["paraloguesData"]]
    fields = {
        "weapons":"rank stats forgedStats forgeOptions repair locations",
        "equipment":"prt rsl weight effect protection resilience location acquire",
        "items":"uses description acquire",
        "abilities":"description source",
        "combat_arts":"might hit crit avoid cost range weapon source effect",
        "spells":"rank uses might hit crit range weight sources type",
        "battalions":"gambit level endurance baseStats maxStats movement location",
        "gambits":"might uses hit range",
        "crests":"majorBearers minorBearers effect activationRate relic crestItem"
    }
    db["reference"] = {key:glossary_records(key,key,val) for key,val in fields.items()}
    db["reference"]["activities"] = activities()
    db["archive"] = {}
    for key in ("battles","quests","dishes","materials","library","presents","scenarios","monastery","supports"):
        rows = {}
        for path, body in directory(key, "en-us"):
            prefix = "/en-us/"+key+"/"
            if path.startswith(prefix) and path[len(prefix):].strip("/") and clean(body):
                rows.setdefault(path,dict(id=path[len(prefix):].strip("/"), name=clean(body), url=ARCHIVE+path))
        db["archive"][key] = list(rows.values())
    for i, chapter in enumerate(db["chapters"]["cindered_shadows"], 86):
        if not any(r["id"]==str(i) for r in db["archive"]["battles"]):
            db["archive"]["battles"].append(dict(id=str(i),name=chapter["mission"],url=f"{ARCHIVE}/en-us/battles/{i}"))
    def calendar(record):
        body = page(record["url"], "calendar-"+"-".join(record["url"].split("/")[-3:-1]))
        battle = re.findall(r'href="/en-us/battles/(\d+)"',body)
        if battle:
            record["battle"] = battle[-1]
        events = re.search(r"<h4>Events</h4>\s*<ul>(.*?)</ul>",body,re.S)
        if events:
            record["events"]=[clean(line) for line in re.findall(r"<li>(.*?)</li>",events[1],re.S)]
    def archive_facts(task):
        key, row = task
        if key == "quests":
            return
        safe_id = row["id"].replace("/", "-")
        body = page(row["url"], "record-"+key+"-"+safe_id).split("<main>")[-1].split("</main>")[0]
        facts = {}
        if key in ("dishes", "presents"):
            for label, section in re.findall(r"<h2>(.*?)</h2>\s*<ul>(.*?)</ul>", body, re.S):
                facts[clean(label)] = [clean(text) for _, text in links.findall(section)]
        elif key == "supports":
            for url, text in links.findall(body):
                rank = clean(text)
                if url.startswith("/en-us/supports/") and rank in ("C","C+","B","B+","A","A+","S"):
                    facts.setdefault(url.split("/")[-2], []).append(rank)
        elif key == "materials":
            for paragraph in re.findall(r"<p>(.*?)</p>",body,re.S):
                for line in re.split(r"<br\s*/?>",paragraph):
                    match=re.match(r"(Price|Rarity)\s*:?\s+(.+)",clean(line))
                    if match: facts[match[1]] = match[2]
        elif key in ("monastery","scenarios"):
            names = [clean(text) for url,text in links.findall(body) if re.fullmatch(r"/en-us/characters/\d+",url)]
            names += re.findall(r'<h3[^>]*>([A-Za-z][\w -]+)</h3>',body) if key=="monastery" else []
            if names: facts["Characters"] = list(dict.fromkeys(n for n in names if n))
        if facts: row["facts"] = facts
    quest_index = page(ARCHIVE+"/en-us/quests/", "en-us-quests")
    quest_rows = {q["url"]:q for q in db["archive"]["quests"]}
    for heading, section in re.findall(r"<h2[^>]*>(.*?)</h2>\s*<ul>(.*?)</ul>",quest_index,re.S):
        for path, _ in links.findall(section):
            if ARCHIVE+path in quest_rows:
                quest_rows[ARCHIVE+path].setdefault("facts",{}).setdefault("Quest giver",[]).append(clean(heading))
    def battle_art(r):
        source=page(r["url"],"battle-"+r["id"])
        conditions = re.findall(r'<h3 class="(?:positive|negative)">([^<]+)</h3>(.*?)</div>',source,re.S)
        if conditions:
            r["facts"] = {key:" ".join(clean(v.replace("</li>","</li> ")).split()) for key,v in conditions}
        match=re.search(r'<img[^>]*src="(https://assets\.fedatamine\.com/3h/[^"]*minimap[^"]+)"',source,re.I)
        if match:
            filename="maps/"+match[1].split("/3h/")[1].replace("/","-")
            r["map"]=filename
            return (match[1],OUT/filename)
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(calendar, chapter_links.values()))
        list(pool.map(archive_facts,((key,r) for key in ("dishes","presents","materials","supports","monastery","scenarios") for r in db["archive"][key])))
        jobs += [j for j in pool.map(battle_art, db["archive"]["battles"]) if j]
        list(pool.map(png, dict.fromkeys(jobs)))
    build_class_and_skill_art(db)
    (OUT/"catalog.json").write_text(json.dumps(db,ensure_ascii=False,separators=(",",":")),encoding="utf8")
    print("Built",len(db["characters"]),"characters,",len(db["classes"]),"classes,",len(jobs),"image references.")

if __name__ == "__main__":
    build()

