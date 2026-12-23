"""Independent count from the six JSONL files. Python 3.10+, standard library.

Usage: python recount.py dataDir predictionsDir
Each result has a numerator (hits) and a denominator (total). For allDates
the unit is a complete group of questions, otherwise it is one question.
"""

import argparse
import csv
import json
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path


def require(ok, message):
    if not ok:
        raise ValueError(message)


def load(folder, name, expected=None):
    records = {}
    with (folder / (name + ".jsonl")).open(encoding="utf-8") as stream:
        for line, raw in enumerate(stream, 1):
            row = json.loads(raw)
            uid = row["id"]
            require(isinstance(uid, str) and uid and uid not in records,
                    f"{name} line {line}: missing or duplicate ID {uid!r}")
            records[uid] = row
    require(records, f"{name} is empty")
    if expected is not None:
        require(records.keys() == expected.keys(),
                f"{name}: {len(expected.keys() - records.keys())} missing, "
                f"{len(records.keys() - expected.keys())} unexpected IDs")
    return records


def timestamp(value):
    moment = datetime.fromisoformat(value)
    require(moment.utcoffset() is not None, f"No UTC offset in {value}")
    return moment


def recount(data, predictions, cases=None):
    sessions = load(data, "sessions")
    questions = load(data, "questions")
    key = load(data, "key", questions)

    # Resolve evidence by membership, without inferring anything from ID text.
    turns, end = {}, {}
    for sid, session in sessions.items():
        for turn in session["turns"]:
            tid, at = turn["id"], timestamp(turn["at"])
            require(tid not in turns, f"Duplicate turn ID {tid}")
            turns[tid] = sid, at
            end[sid] = max(end.get(sid, at), at)
        require(sid in end, f"Empty session {sid}")

    cutoff = {qid: timestamp(q["asOf"]) for qid, q in questions.items()}

    def visible(qid, sid):
        require(sid in sessions and sessions[sid]["world"] == questions[qid]["world"]
                and end[sid] <= cutoff[qid], f"{qid}: invisible session {sid}")

    targets = {}
    multi, long_span, change = set(), set(), set()
    groups = defaultdict(set)
    for qid, question in questions.items():
        groups[question["world"], question["question"]].add(qid)
        evidence = key[qid]["evidence"]
        if not evidence:
            continue
        targets[qid] = {turns[tid][0] for tid in evidence}
        for sid in targets[qid]:
            visible(qid, sid)
        if len(targets[qid]) > 1:
            multi.add(qid)
        if cutoff[qid] - min(turns[tid][1] for tid in evidence) >= timedelta(days=365):
            long_span.add(qid)
        if key[qid]["type"] == "change":
            change.add(qid)

    # Select groups globally before testing containment in a time window.
    dated = [ids for ids in groups.values()
             if len({cutoff[i] for i in ids}) >= 2 and ids <= targets.keys()
             and len({key[i]["answer"] for i in ids}) > 1]
    periods = {"all": set(questions),
               "development": {i for i, t in cutoff.items() if 2025 <= t.year <= 2032},
               "forward": {i for i, t in cutoff.items() if 2033 <= t.year <= 2034}}
    require(periods["all"] == periods["development"] | periods["forward"],
            "Question outside the two time windows")

    result = {"sessions": len(sessions), "turns": len(turns), "periods": {}}
    for period, ids in periods.items():
        result["periods"][period] = {"questions": len(ids), "methods": {}}

    missing = {qid: {} for qid in long_span}
    for method in ("recent", "bm25", "whale"):
        rows = load(predictions, method, questions)
        any_hit, full_hit = set(), set()
        for qid, row in rows.items():
            ranked = row["ranked"]
            require(isinstance(ranked, list) and len(set(ranked)) == len(ranked),
                    f"{method} {qid}: invalid ranking or repeated session")
            for sid in ranked:
                visible(qid, sid)
            if qid not in targets:
                continue
            top = set(ranked[:5])
            if qid in long_span:
                missing[qid][method] = targets[qid] - top
            if top & targets[qid]:
                any_hit.add(qid)
            if targets[qid] <= top:
                full_hit.add(qid)

        for period, ids in periods.items():
            def count(pool, hits):
                eligible = ids.intersection(pool)
                return {"hits": len(eligible & hits), "total": len(eligible)}

            within = [group for group in dated if group <= ids]
            result["periods"][period]["methods"][method] = {
                "anyAt5": count(targets, any_hit),
                "allAt5": count(targets, full_hit),
                "multiSessionAllAt5": count(multi, full_hit),
                "span365AllAt5": count(long_span, full_hit),
                "changeAllAt5": count(change, full_hit),
                "allDates": {"hits": sum(g <= full_hit for g in within),
                             "total": len(within)},
            }
    if cases is not None:
        def lag(qid):
            return (cutoff[qid] - min(turns[t][1] for t in key[qid]["evidence"])).days

        def sessions_text(ids):
            return " ".join(sorted(ids, key=end.get))

        with cases.open("x", encoding="utf-8", newline="") as stream:
            writer = csv.writer(stream, delimiter="\t", lineterminator="\n")
            writer.writerow(["题号", "提问日", "相隔整天", "问题", "所需会话", "最近五场漏掉",
                             "BM25漏掉", "Whale漏掉", "两种检索集齐情况"])
            for qid in sorted(long_span, key=lambda i: (-lag(i), i)):
                m = missing[qid]
                both = {(False, False): "都没齐", (True, True): "都齐",
                        (True, False): "仅BM25齐", (False, True): "仅Whale齐"}
                writer.writerow([qid, cutoff[qid].date(), lag(qid), questions[qid]["question"],
                                 sessions_text(targets[qid]), sessions_text(m["recent"]),
                                 sessions_text(m["bm25"]), sessions_text(m["whale"]),
                                 both[not m["bm25"], not m["whale"]]])
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("dataDir", type=Path)
    parser.add_argument("predictionsDir", type=Path)
    parser.add_argument("--cases", type=Path, help="New TSV path for the 365-day subset")
    args = parser.parse_args()
    print(json.dumps(recount(args.dataDir, args.predictionsDir, args.cases), indent=2))
